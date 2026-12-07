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
 * recommendation grounded in the active 8 SNP, Rapor Pendidikan scores, and
 * Kurikulum Merdeka Pembelajaran Mendalam (Deep Learning) Update 2026.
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
    : 'Diagnosis akar masalah prioritas dan pemetaan program benahi RKT berbasis Kurikulum Merdeka Deep Learning 2026 & ARKAS 4.3.2';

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
            return `${idx + 1}. **${ind.code} ${ind.name} (Skor ${ind.score} — ${statusText})**: Diperlukan pergeseran dari hafalan menuju Pembelajaran Mendalam (Memahami–Mengaplikasi–Merefleksi), asesmen diagnostik awal, serta lesson study guru melalui Kombel.`;
          })
          .join('\n')
      : `1. **A.2 Kemampuan Numerasi (62.1 — Sedang)**: Diperlukan pembelajaran numerasi Bermakna berbasis pemecahan masalah nyata dan alat peraga manipulatif.\n2. **D.10 Iklim Inklusivitas (66.5 — Sedang)**: Diperlukan penyusunan PPI adaptif dan lingkungan kelas Menggembirakan yang ramah peserta didik berkebutuhan khusus.`;

  return `### HASIL ANALISIS MENDALAM AKAR MASALAH & KURIKULUM MERDEKA DEEP LEARNING (UPDATE 2026)
**Satuan Pendidikan**: ${schoolName} (NPSN: ${npsn})
**Rata-Rata Capaian 8 SNP**: ${avgSnp} / 100
**Fokus Telaah**: ${focusTopic}

#### 1. DIAGNOSIS STRATEGIS & KORELASI ANTAR STANDAR
- **Kesenjangan Utama**: Capaian terendah saat ini berada pada ${lowestSnpLine}. Kesenjangan pada standar masukan dan proses ini berpengaruh langsung terhadap penguasaan kompetensi berpikir tingkat tinggi peserta didik pada Rapor Pendidikan.
- **Kekuatan Sekolah**: Capaian tertinggi ditunjukkan pada ${highestSnpLine} yang menjadi modal kuat untuk menggerakkan transformasi pembelajaran lintas kelas secara kolaboratif.

#### 2. PENDEKATAN KURIKULUM MERDEKA DEEP LEARNING (UPDATE 2026)
- **3 Prinsip Pembelajaran Mendalam**:
  - **Berkesadaran (Mindful)**: Asesmen diagnostik awal & refleksi metakognitif siswa di setiap akhir topik prioritas.
  - **Bermakna (Meaningful)**: Proyek inkuiri & numerasi/literasi terapan yang mengaitkan konsep kelas dengan persoalan nyata lingkungan sekitar.
  - **Menggembirakan (Joyful)**: Lingkungan kelas aman, inklusif, dan bebas perundungan dengan media ajar interaktif & Ruang GTK.
- **3 Pengalaman Belajar & 8 Dimensi Profil Lulusan**: Mengarahkan alur kelas dari **Memahami → Mengaplikasi → Merefleksi** untuk menumbuhkan **Penalaran Kritis, Kreativitas, Kolaborasi, Komunikasi, Kemandirian, Kewargaan, Keimanan & Ketakwaan, serta Kesehatan**.

#### 3. IDENTIFIKASI AKAR MASALAH UTAMA (BERBASIS RAPOR PENDIDIKAN)
${rootCauseBullets}

#### 4. REKOMENDASI INTERVENSI RKT (TW I – TW IV)
- **Program Berbayar (ARKAS 4.3.2)**:
  - Penguatan kompetensi guru (Deep Learning 2026 & Asesmen Autentik) serta penyediaan perangkat ajar/media manipulatif kontekstual pada TW I–II untuk indikator prioritas.
  - Pengadaan koleksi buku bacaan bermutu/pojok baca serta perangkat pendukung inklusivitas pada TW II–IV.
- **Program Tidak Berbayar / Swadaya (Non-ARKAS · Rp 0)**:
  - Optimalisasi **Komunitas Belajar (Kombel)** dwi-mingguan untuk *lesson study* Berkesadaran–Bermakna–Menggembirakan dan berbagi praktik baik Ruang GTK tanpa membebani anggaran BOS.
  - Pembiasaan literasi-numerasi 15 menit, proyek kokurikuler bersama orang tua/komite, dan supervisi klinis kepala sekolah sepanjang tahun ajaran.

#### 5. PEMETAAN KODE REKENING ARKAS 4.3.2 KEMENDIKDASMEN
- **04.06.05 (Standar PTK)**: Peningkatan Kompetensi Guru (Bimtek Pembelajaran Mendalam 2026, PBD, Numerasi, Literasi & Layanan Inklusif).
- **03.03.02 (Standar Proses)**: Pengembangan Kegiatan Literasi dan Numerasi (Kit Manipulatif & Modul Kontekstual).
- **02.02.01 (Standar Isi)**: Pengembangan Perpustakaan dan Penyediaan Buku Bacaan Bermutu / Pojok Baca.
- **02.06.01 (Standar Isi / PTK)**: Kegiatan Diskusi Kolaborasi Pengembangan RPP/Modul Ajar Deep Learning (KKG/MGMP/Kombel).
- **NON-ARKAS (Rp 0 — Kolom Kode Dikosongkan di Lembar RKT)**: Kombel Lesson Study, Gerakan Literasi-Numerasi Harian, dan Supervisi Klinis Akademik.

#### 6. CATATAN TINDAK LANJUT & SUPERVISI
Seluruh hasil analisis di atas dapat langsung diterapkan ke **Generator RKT** maupun diekspor ke **Hasil Output RKT (Format 9 Kolom)** serta disiapkan untuk Kertas Kerja T-1 ARKAS 4.3.2.`;
}
