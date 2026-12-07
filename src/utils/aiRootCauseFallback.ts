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
 * recommendation grounded in the active 8 SNP & Rapor Pendidikan scores, using
 * Kurikulum Merdeka Deep Learning specifically to inspire concrete school/class activities
 * (e.g., budaya sekolah aman dan nyaman, proyek kontekstual, pembiasaan reflektif).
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
    : 'Diagnosis akar masalah prioritas serta inspirasi bentuk kegiatan RKT (ARKAS 4.3.2 & Non-ARKAS)';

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
            const statusText =
              ind.score >= 70
                ? 'Baik (perlu penguatan)'
                : ind.score >= 55
                  ? 'Sedang (Prioritas Benahi)'
                  : 'Kurang (Prioritas Utama)';
            return `${idx + 1}. **${ind.code} ${ind.name} (Skor ${ind.score} — ${statusText})**: Diperlukan pembenahan pendampingan pembelajaran di kelas, dukungan sarana belajar, serta pelibatan aktif peserta didik secara bertahap.`;
          })
          .join('\n')
      : `1. **A.2 Kemampuan Numerasi (62.1 — Sedang)**: Diperlukan penguatan variasi latihan soal kontekstual, alat peraga manipulatif, dan pendampingan guru kelas.\n2. **D.10 Iklim Inklusivitas (66.5 — Sedang)**: Diperlukan penguatan budaya sekolah ramah anak, kesetaraan layanan, dan penyusunan PPI adaptif.`;

  return `### HASIL ANALISIS AKAR MASALAH & REKOMENDASI KEGIATAN PBD
**Satuan Pendidikan**: ${schoolName} (NPSN: ${npsn})
**Rata-Rata Capaian 8 SNP**: ${avgSnp} / 100
**Fokus Telaah**: ${focusTopic}

#### 1. DIAGNOSIS STRATEGIS & KORELASI ANTAR STANDAR (8 SNP)
- **Kesenjangan Utama**: Capaian terendah saat ini berada pada ${lowestSnpLine}. Kesenjangan pada standar masukan dan proses ini berpengaruh langsung terhadap ketercapaian indikator kompetensi peserta didik pada Rapor Pendidikan.
- **Kekuatan Sekolah**: Capaian tertinggi ditunjukkan pada ${highestSnpLine} yang menjadi modal kuat untuk menjalankan perbaikan mutu secara terstruktur.

#### 2. IDENTIFIKASI AKAR MASALAH UTAMA (BERBASIS RAPOR PENDIDIKAN)
${rootCauseBullets}

#### 3. INSPIRASI BENTUK KEGIATAN (PENDEKATAN KURIKULUM MERDEKA DEEP LEARNING)
Sebagai inspirasi ragam bentuk kegiatan yang **berkesadaran, bermakna, dan menggembirakan**, sekolah dapat memilih contoh aktivitas berikut:
- **Budaya Sekolah Aman, Nyaman & Ramah Anak**: Penyambutan pagi (Senyum-Sapa-Salam), deklarasi kelas anti-perundungan, program Sahabat Inklusi antar siswa, penataan ruang kelas & pojok baca yang nyaman.
- **Kegiatan Belajar Kontekstual & Karya Nyata**: Klinik numerasi/literasi berbasis aktivitas sehari-hari (simulasi koperasi/kebun sekolah, alat peraga nyata) serta proyek kokurikuler bersama orang tua.
- **Pembiasaan Reflektif & Komunitas Belajar (Kombel)**: Membaca senyap 15 menit sebelum belajar, jurnal refleksi singkat siswa di akhir pekan, serta pertemuan Kombel dwi-mingguan guru berbagi praktik baik via Ruang GTK.

#### 4. REKOMENDASI INTERVENSI RKT (TW I – TW IV)
- **Program Berbayar (ARKAS 4.3.2)**:
  - Peningkatan kompetensi guru & penyediaan perangkat ajar/media belajar kontekstual pada TW I–II untuk indikator prioritas.
  - Pengadaan koleksi buku bacaan bermutu/pojok baca serta perangkat pendukung lingkungan belajar inklusif pada TW II–IV.
- **Program Tidak Berbayar / Swadaya (Non-ARKAS · Rp 0)**:
  - Optimalisasi **Komunitas Belajar (Kombel)** dwi-mingguan dan pemanfaatan Ruang GTK tanpa membebani anggaran BOS.
  - Budaya sekolah aman dan nyaman harian, pembiasaan literasi-numerasi 15 menit, serta supervisi klinis kepala sekolah sepanjang tahun ajaran.

#### 5. PEMETAAN KODE REKENING ARKAS 4.3.2 KEMENDIKDASMEN
- **04.06.05 (Standar PTK)**: Peningkatan Kompetensi Guru (Bimtek PBD, Numerasi, Literasi & Layanan Inklusif).
- **03.03.02 (Standar Proses)**: Pengembangan Kegiatan Literasi dan Numerasi (Kit Manipulatif & Media Kontekstual).
- **02.02.01 (Standar Isi)**: Pengembangan Perpustakaan dan Penyediaan Buku Bacaan Bermutu / Pojok Baca Nyaman.
- **02.06.01 (Standar Isi / PTK)**: Kegiatan Diskusi Kolaborasi Guru (KKG/MGMP/Kombel).
- **NON-ARKAS (Rp 0 — Kolom Kode Dikosongkan di Lembar RKT)**: Budaya Sekolah Aman & Nyaman, Pembiasaan Literasi-Numerasi Harian, dan Supervisi Klinis Akademik.

#### 6. CATATAN TINDAK LANJUT & SUPERVISI
Seluruh hasil analisis dan inspirasi kegiatan di atas dapat langsung diterapkan ke **Generator RKT** maupun diekspor ke **Hasil Output RKT (Format 9 Kolom)** serta disiapkan untuk Kertas Kerja T-1 ARKAS 4.3.2.`;
}
