export interface MinimalSnpInput {
  code: string;
  name?: string;
  score: number;
  scale7?: number;
  category?: string;
}

export interface MinimalRaporInput {
  code: string;
  name: string;
  score: number;
  label?: string;
}

export interface DeterministicRootCauseParams {
  schoolName?: string;
  npsn?: string;
  snpScores?: MinimalSnpInput[];
  raporPendidikan?: MinimalRaporInput[];
  userQuery?: string;
}

/**
 * Generates a structured, school-specific root-cause analysis & RKT + ARKAS 4.3.2
 * recommendation grounded in the active 8 SNP & Rapor Pendidikan scores.
 * Used as an immediate analytical fallback on both server and client if live AI is unavailable.
 */
export function buildDeterministicRootCauseAnalysis(
  params: DeterministicRootCauseParams
): string {
  const schoolName = params.schoolName?.trim() || 'SD NEGERI GUNUNGSARI 04 BATU';
  const npsn = params.npsn?.trim() || '20536900';
  const snpList = Array.isArray(params.snpScores) ? [...params.snpScores] : [];
  const raporList = Array.isArray(params.raporPendidikan) ? [...params.raporPendidikan] : [];

  const sortedSnp = [...snpList].sort((a, b) => a.score - b.score);
  const lowestSnp = sortedSnp[0];
  const secondLowestSnp = sortedSnp[1];
  const highestSnp = sortedSnp[sortedSnp.length - 1];

  const sortedRapor = [...raporList].sort((a, b) => a.score - b.score);
  const priorityRapor = sortedRapor.filter((r) => r.score < 75).slice(0, 3);
  const fallbackTopRapor = priorityRapor.length > 0 ? priorityRapor : sortedRapor.slice(0, 3);

  const avgSnp =
    snpList.length > 0
      ? (snpList.reduce((acc, s) => acc + s.score, 0) / snpList.length).toFixed(1)
      : '75.9';

  const focusTopic = params.userQuery?.trim()
    ? params.userQuery.trim()
    : 'Diagnosis akar masalah prioritas dan pemetaan program benahi RKT berbasis ARKAS 4.3.2';

  const lowestSnpLine = lowestSnp
    ? `**${lowestSnp.name || lowestSnp.code} (${lowestSnp.score})**${
        secondLowestSnp ? ` dan **${secondLowestSnp.name || secondLowestSnp.code} (${secondLowestSnp.score})**` : ''
      }`
    : '**Standar Sarana Prasarana (62.4)** dan **Standar Proses (68.1)**';

  const highestSnpLine = highestSnp
    ? `**${highestSnp.name || highestSnp.code} (${highestSnp.score})**`
    : '**Standar Pengelolaan (82.3)**';

  const rootCauseBullets =
    fallbackTopRapor.length > 0
      ? fallbackTopRapor
          .map((ind, idx) => {
            const statusText = ind.score >= 70 ? 'Baik (perlu penguatan)' : ind.score >= 55 ? 'Sedang (Prioritas Benahi)' : 'Kurang (Prioritas Utama)';
            return `${idx + 1}. **${ind.code} ${ind.name} (Skor ${ind.score} — ${statusText})**: Diperlukan penguatan praktik pembelajaran terdiferensiasi, asesmen diagnostik awal, serta pendampingan guru secara berkala melalui Komunitas Belajar (Kombel).`;
          })
          .join('\n')
      : `1. **A.2 Kemampuan Numerasi (62.1 — Sedang)**: Diperlukan penguatan strategi pembelajaran numerasi kontekstual dan alat peraga manipulatif.\n2. **D.10 Iklim Inklusivitas (66.5 — Sedang)**: Diperlukan penyusunan PPI adaptif dan pengayaan media ramah peserta didik berkebutuhan khusus.`;

  return `### HASIL ANALISIS MENDALAM AKAR MASALAH & PETA MUTU PENDIDIKAN
**Satuan Pendidikan**: ${schoolName} (NPSN: ${npsn})
**Rata-Rata Capaian 8 SNP**: ${avgSnp} / 100
**Fokus Telaah**: ${focusTopic}

#### 1. DIAGNOSIS STRATEGIS & KORELASI ANTAR STANDAR
- **Kesenjangan Utama**: Capaian terendah saat ini berada pada ${lowestSnpLine}. Kesenjangan pada standar masukan dan proses ini berpengaruh langsung terhadap capaian kompetensi peserta didik pada Rapor Pendidikan.
- **Kekuatan Sekolah**: Capaian tertinggi ditunjukkan pada ${highestSnpLine} yang menjadi modal kuat untuk menggerakkan perbaikan mutu lintas standar secara kolaboratif.

#### 2. IDENTIFIKASI AKAR MASALAH UTAMA (BERBASIS RAPOR PENDIDIKAN)
${rootCauseBullets}

#### 3. REKOMENDASI INTERVENSI RKT (TW I – TW IV)
- **Program Berbayar (ARKAS 4.3.2)**:
  - Penguatan kompetensi guru dan penyediaan perangkat ajar/media pembelajaran kontekstual pada TW I–II untuk indikator prioritas.
  - Pengadaan koleksi buku bacaan bermutu/pojok baca serta asesmen formatif-sumatif berkala pada TW II–IV.
- **Program Tidak Berbayar / Swadaya (Non-ARKAS · Rp 0)**:
  - Optimalisasi **Komunitas Belajar (Kombel)** guru dwi-mingguan untuk telaah modul ajar dan berbagi praktik baik tanpa membebani anggaran BOS.
  - Pembiasaan literasi-numerasi 15 menit sebelum pembelajaran, supervisi klinis kepala sekolah, dan piket TPPK ramah anak sepanjang tahun ajaran.

#### 4. PEMETAAN KODE REKENING ARKAS 4.3.2 KEMENDIKDASMEN
- **04.06.05 (Standar PTK)**: Peningkatan Kompetensi Guru (Bimtek PBD, Numerasi, Literasi & Layanan Inklusif).
- **03.03.02 (Standar Proses)**: Pengembangan Kegiatan Literasi dan Numerasi (Kit Manipulatif & Modul Kontekstual).
- **02.02.01 (Standar Isi)**: Pengembangan Perpustakaan dan Penyediaan Buku Bacaan Bermutu / Pojok Baca.
- **02.06.01 (Standar Isi / PTK)**: Kegiatan Diskusi Kolaborasi Pengembangan RPP/Modul Ajar (KKG/MGMP/Kombel).
- **NON-ARKAS (Rp 0 — Kolom Kode Dikosongkan di Lembar RKT)**: Kombel Intra-Sekolah, Gerakan Literasi Harian, dan Supervisi Klinis Akademik.

#### 5. CATATAN TINDAK LANJUT & SUPERVISI
Seluruh hasil analisis di atas dapat langsung diterapkan ke **Generator RKT** maupun diekspor ke **Hasil Output RKT (Format 9 Kolom)** serta disiapkan untuk Kertas Kerja T-1 ARKAS 4.3.2.`;
}
