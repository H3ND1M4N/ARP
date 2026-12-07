import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_RAPOR_INDICATORS,
  DEFAULT_SCHOOL,
  DEFAULT_SNP_STANDARDS,
} from '../data/simantapData';
import { generateRktFromRapor } from './petaMutuMath';
import {
  buildIntegratedStrategicSynthesis,
  buildIrbRows,
  buildSoarMatrix,
  buildSwotMatrix,
  CustomSoarEntry,
  formatSoarReportText,
  loadCustomSoarEntries,
  saveCustomSoarEntries,
} from './soarAnalysis';
import { StorageLike } from './storagePersistence';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

test('buildSoarMatrix, buildIrbRows, and buildSwotMatrix synthesize school SNP, Rapor, and RKT data', () => {
  const customSchool = {
    ...DEFAULT_SCHOOL,
    npsn: '20536988',
    name: 'SD NEGERI PANDANREJO 02 BATU',
  };
  const rkt = generateRktFromRapor(DEFAULT_RAPOR_INDICATORS, customSchool, '2026/2027').items;
  const matrix = buildSoarMatrix(
    customSchool,
    DEFAULT_SNP_STANDARDS,
    DEFAULT_RAPOR_INDICATORS,
    rkt
  );
  const irbRows = buildIrbRows(DEFAULT_SNP_STANDARDS, DEFAULT_RAPOR_INDICATORS, rkt);
  const swot = buildSwotMatrix(
    customSchool,
    DEFAULT_SNP_STANDARDS,
    DEFAULT_RAPOR_INDICATORS,
    rkt
  );

  assert.equal(matrix.schoolName, 'SD NEGERI PANDANREJO 02 BATU');
  assert.equal(matrix.npsn, '20536988');
  assert.ok(matrix.overallSnpAverage > 0);
  assert.ok(matrix.strengths.length >= 4);
  assert.ok(matrix.opportunities.length >= 4);
  assert.ok(matrix.aspirations.length >= 3);
  assert.ok(matrix.results.length >= 3);

  assert.equal(irbRows.length, 4);
  assert.ok(irbRows.every((r) => r.identifikasi && r.refleksi && r.benahiArkas && r.benahiNonArkas));

  assert.ok(swot.strengths.length >= 3);
  assert.ok(swot.weaknesses.length >= 3);
  assert.ok(swot.opportunities.length >= 3);
  assert.ok(swot.threats.length >= 3);
  assert.ok(matrix.results.some((r) => r.evidence.includes('ARKAS 4.3.2')));
});

test('buildIntegratedStrategicSynthesis selects best-fit strategy and top 3 ARKAS + Non-ARKAS actions', () => {
  const rkt = generateRktFromRapor(DEFAULT_RAPOR_INDICATORS, DEFAULT_SCHOOL, '2026/2027').items;
  const synthesis = buildIntegratedStrategicSynthesis(
    DEFAULT_SCHOOL,
    DEFAULT_SNP_STANDARDS,
    DEFAULT_RAPOR_INDICATORS,
    rkt
  );

  assert.ok(synthesis.recommendedApproachTitle.includes('Pilihan Terbaik AI'));
  assert.ok(
    synthesis.activityGuide.sectionTitle.includes('Inspirasi Bentuk Kegiatan')
  );
  assert.equal(synthesis.activityGuide.inspirations.length, 3);
  assert.ok(
    synthesis.activityGuide.inspirations.some((i) =>
      i.title.includes('Budaya Sekolah Aman, Nyaman & Ramah Anak')
    )
  );
  assert.equal(synthesis.frameworkComparison.length, 4);
  assert.equal(synthesis.frameworkComparison.filter((f) => f.isRecommended).length, 1);
  assert.equal(synthesis.topBestActions.length, 3);
  assert.ok(synthesis.topBestActions.every((a) => Boolean(a.activityInspiration)));
  assert.ok(synthesis.topBestActions.some((a) => a.fundingType === 'ARKAS 4.3.2'));
  assert.ok(synthesis.topBestActions.some((a) => a.fundingType === 'Non-ARKAS (Rp 0)'));
});

test('saveCustomSoarEntries, loadCustomSoarEntries, and formatSoarReportText include SOAR, IRB, SWOT, and AI Best Choice', () => {
  const storage = createMemoryStorage();
  const entries: CustomSoarEntry[] = [
    {
      id: 'soar-1',
      npsn: DEFAULT_SCHOOL.npsn,
      dimension: 'aspirations',
      title: 'Klinik Numerasi Berbasis Komite Sekolah',
      evidence: 'Melibatkan orang tua dalam pendampingan berhitung kontekstual di rumah.',
      metricLabel: 'TW II - TW IV',
      createdAt: '2026-12-07T00:00:00.000Z',
    },
  ];

  assert.equal(saveCustomSoarEntries(entries, storage), true);
  const loaded = loadCustomSoarEntries(storage);
  assert.equal(loaded.length, 1);

  const rkt = generateRktFromRapor(DEFAULT_RAPOR_INDICATORS, DEFAULT_SCHOOL, '2026/2027').items;
  const matrix = buildSoarMatrix(
    DEFAULT_SCHOOL,
    DEFAULT_SNP_STANDARDS,
    DEFAULT_RAPOR_INDICATORS,
    rkt
  );
  const irbRows = buildIrbRows(DEFAULT_SNP_STANDARDS, DEFAULT_RAPOR_INDICATORS, rkt);
  const swot = buildSwotMatrix(
    DEFAULT_SCHOOL,
    DEFAULT_SNP_STANDARDS,
    DEFAULT_RAPOR_INDICATORS,
    rkt
  );
  const bestChoice = buildIntegratedStrategicSynthesis(
    DEFAULT_SCHOOL,
    DEFAULT_SNP_STANDARDS,
    DEFAULT_RAPOR_INDICATORS,
    rkt
  );

  const text = formatSoarReportText(matrix, loaded, irbRows, swot, bestChoice);
  assert.ok(text.includes('LAPORAN ANALISIS TERPADU (SOAR + IRB + SWOT & PILIHAN TERBAIK AI)'));
  assert.ok(text.includes('Inspirasi Bentuk Kegiatan (Pendekatan Kurikulum Merdeka Deep Learning)'));
  assert.ok(text.includes('=== ANALISIS IRB (IDENTIFIKASI - REFLEKSI - BENAHI) ==='));
  assert.ok(text.includes('=== MATRIKS SOAR ==='));
  assert.ok(text.includes('=== MATRIKS SWOT ==='));
  assert.ok(text.includes('Klinik Numerasi Berbasis Komite Sekolah'));
});
