import { RaporIndicator, RootCauseItem, SchoolProfile, SnpStandardData } from '../data/simantapData';

/**
 * Menghasilkan pohon analisis akar masalah (Root Cause PBD) secara dinamis
 * mengikuti Rapor Pendidikan dan 8 SNP sekolah aktif (bukan statis satu sekolah).
 */
export function buildDynamicRootCauses(
  school: SchoolProfile,
  standards: SnpStandardData[],
  indicators: RaporIndicator[]
): RootCauseItem[] {
  const safeStandards = Array.isArray(standards) ? standards : [];
  const safeIndicators = Array.isArray(indicators) ? indicators : [];

  const sortedIndAsc = [...safeIndicators].sort((a, b) => a.score - b.score);
  const priorityInds = sortedIndAsc.filter((i) => i.score < 75).slice(0, 3);
  const targetInds = priorityInds.length > 0 ? priorityInds : sortedIndAsc.slice(0, 2);

  const sortedSnpAsc = [...safeStandards].sort((a, b) => a.score - b.score);
  const lowestSnp = sortedSnpAsc[0];
  const secondLowestSnp = sortedSnpAsc[1];
  const prosesSnp = safeStandards.find((s) => s.code === 'PROSES') || sortedSnpAsc[1];
  const ptkSnp = safeStandards.find((s) => s.code === 'PTK') || sortedSnpAsc[2];

  return targetInds.map((ind, idx) => {
    const targetScore = Math.max(75, Math.min(88, Math.round(ind.score + 10)));
    const isIklim = ind.code.startsWith('D.4') || ind.code.startsWith('D.8') || ind.code.startsWith('D.10');

    return {
      id: `rc-dyn-${ind.code}-${idx}`,
      issueIndicator: `${ind.code} · ${ind.name} (${ind.label})`,
      currentScore: ind.score,
      targetScore,
      rootCauses: [
        {
          level: `Akar Masalah #1 (${lowestSnp ? lowestSnp.name : 'Standar Sarpras'})`,
          factor: lowestSnp
            ? `Kesenjangan ${lowestSnp.name} (Skor ${lowestSnp.score.toFixed(1)} / Target ${lowestSnp.target.toFixed(1)})`
            : 'Keterbatasan Sarana & Media Belajar',
          description: isIklim
            ? `Lingkungan fisik kelas, pojok nyaman, dan fasilitas ramah peserta didik di ${school.name} perlu ditata ulang agar mendukung kenyamanan belajar semua anak.`
            : `Ketersediaan alat peraga kontekstual, buku pengayaan, dan dukungan perangkat ajar untuk ${ind.name} di ${school.name} belum merata di seluruh ${school.classesCount} rombel.`,
          suggestedAction: isIklim
            ? `Penataan kelas ramah anak, pojok aman/inklusi & media layanan adaptif (ARKAS 4.3.2 & Non-ARKAS)`
            : `Pengadaan alat peraga kontekstual & pojok baca aktif pendukung ${ind.code} (ARKAS 4.3.2)`,
        },
        {
          level: `Akar Masalah #2 (${prosesSnp ? prosesSnp.name : 'Standar Proses'})`,
          factor: prosesSnp
            ? `Penerapan Kurikulum & Pembelajaran (${prosesSnp.score.toFixed(1)})`
            : 'Variasi Metode Pembelajaran & Asesmen',
          description: isIklim
            ? `Diperlukan integrasi pembiasaan budaya sekolah aman & nyaman serta proyek kokurikuler yang melatih empati, toleransi, dan keterlibatan siswa.`
            : `Pembelajaran masih cenderung satu arah dan belum rutin diawali asesmen diagnostik awal sehingga kebutuhan belajar siswa yang beragam belum tertangani optimal.`,
          suggestedAction: isIklim
            ? `Penguatan budaya sekolah aman, nyaman & program Sahabat Inklusi bersama orang tua (Non-ARKAS Rp 0)`
            : `Penerapan klinik belajar kontekstual & asesmen formatif rutin lintas mapel (KSP & RKT)`,
        },
        {
          level: `Akar Masalah #3 (${ptkSnp ? ptkSnp.name : 'Standar PTK'})`,
          factor: ptkSnp
            ? `Kolaborasi & Pendampingan ${school.teachersCount} Pendidik (${ptkSnp.score.toFixed(1)})`
            : 'Komunitas Belajar (Kombel) & Supervisi Guru',
          description: `Belum seluruh guru memanfaatkan forum Komunitas Belajar (Kombel) dan Ruang GTK secara rutin untuk berbagi praktik baik pemecahan masalah ${ind.name}.`,
          suggestedAction: `Pertemuan Kombel dwi-mingguan, peer-coaching & supervisi klinis Kepala Sekolah (Non-ARKAS Rp 0)`,
        },
      ],
    };
  });
}
