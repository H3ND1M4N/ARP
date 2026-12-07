import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_RAPOR_INDICATORS,
  DEFAULT_SCHOOL,
  DEFAULT_SNP_STANDARDS,
} from '../data/simantapData';
import { generateRktFromRapor } from './petaMutuMath';
import {
  buildSoarMatrix,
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

test('buildSoarMatrix populates all 4 SOAR quadrants from active school SNP, Rapor, and RKT data', () => {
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

  assert.equal(matrix.schoolName, 'SD NEGERI PANDANREJO 02 BATU');
  assert.equal(matrix.npsn, '20536988');
  assert.ok(matrix.overallSnpAverage > 0);
  assert.ok(matrix.strengths.length >= 4);
  assert.ok(matrix.opportunities.length >= 4);
  assert.ok(matrix.aspirations.length >= 3);
  assert.ok(matrix.results.length >= 3);

  // Highest SNP (Pengelolaan 82.3 / SKL 81.5) should appear in Strengths
  assert.ok(
    matrix.strengths.some((s) => s.title.includes('Standar Pengelolaan') || s.title.includes('SKL'))
  );
  // Lowest Rapor indicator (A.2 Numerasi / D.10 Iklim Inklusivitas) should appear in Opportunities
  assert.ok(
    matrix.opportunities.some((o) => o.title.includes('A.2') || o.title.includes('D.10'))
  );
  // Results should cite ARKAS 4.3.2 and Non-ARKAS counts
  assert.ok(matrix.results.some((r) => r.evidence.includes('ARKAS 4.3.2')));
});

test('saveCustomSoarEntries, loadCustomSoarEntries, and formatSoarReportText handle custom notes cleanly', () => {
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
  assert.equal(loaded[0].title, 'Klinik Numerasi Berbasis Komite Sekolah');

  const rkt = generateRktFromRapor(DEFAULT_RAPOR_INDICATORS, DEFAULT_SCHOOL, '2026/2027').items;
  const matrix = buildSoarMatrix(
    DEFAULT_SCHOOL,
    DEFAULT_SNP_STANDARDS,
    DEFAULT_RAPOR_INDICATORS,
    rkt
  );
  const text = formatSoarReportText(matrix, loaded);
  assert.ok(text.includes('ANALISIS SOAR SATUAN PENDIDIKAN'));
  assert.ok(text.includes('Klinik Numerasi Berbasis Komite Sekolah'));
  assert.ok(text.includes('3. ASPIRATIONS (ASPIRASI)'));
});
