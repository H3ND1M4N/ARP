import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SCHOOL,
  DEFAULT_SNP_STANDARDS,
  DEFAULT_RAPOR_INDICATORS,
} from '../data/simantapData';
import { generateRktFromRapor } from './petaMutuMath';
import { extractTextFromDocxBuffer } from './kurikulumUpdater';
import {
  buildUnifiedCurriculumReport,
  createCurriculumReportDocxBuffer,
  loadPersistedUnifiedReportDigest,
  savePersistedUnifiedReportDigest,
} from './unifiedQualityReport';
import { StorageLike } from './storagePersistence';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

test('buildUnifiedCurriculumReport synthesizes 5 formal curriculum chapter sections grounded in active school & Rapor Pendidikan', () => {
  const customSchool = {
    ...DEFAULT_SCHOOL,
    npsn: '20536888',
    name: 'SD NEGERI JUNREJO 01 BATU',
    studentsCount: 192,
    classesCount: 6,
    teachersCount: 13,
  };
  const customIndicators = DEFAULT_RAPOR_INDICATORS.map((ind) =>
    ind.code === 'A.2' ? { ...ind, score: 58.4, label: 'Kurang' as const } : ind
  );
  const rktItems = generateRktFromRapor(customIndicators, customSchool, '2026/2027').items;

  const report = buildUnifiedCurriculumReport(
    customSchool,
    DEFAULT_SNP_STANDARDS,
    customIndicators,
    rktItems,
    '2026/2027'
  );

  assert.equal(report.schoolName, 'SD NEGERI JUNREJO 01 BATU');
  assert.equal(report.sections.length, 5);
  assert.ok(report.chapterTitle.includes('BAB I. ANALISIS KARAKTERISTIK'));
  assert.ok(report.fullChapterText.includes('Permendikdasmen Nomor 13 Tahun 2025'));
  assert.ok(report.fullChapterText.includes('192 peserta didik'));
  assert.ok(report.fullChapterText.includes('58.4'));
  assert.ok(report.characteristicsDigestForKsp.includes('SD NEGERI JUNREJO 01 BATU'));
});

test('createCurriculumReportDocxBuffer generates readable Word .docx & persistence stores digest per NPSN', async () => {
  const rktItems = generateRktFromRapor(DEFAULT_RAPOR_INDICATORS, DEFAULT_SCHOOL, '2026/2027').items;
  const report = buildUnifiedCurriculumReport(
    DEFAULT_SCHOOL,
    DEFAULT_SNP_STANDARDS,
    DEFAULT_RAPOR_INDICATORS,
    rktItems
  );

  const docxBytes = await createCurriculumReportDocxBuffer(report, DEFAULT_SCHOOL);
  const extracted = await extractTextFromDocxBuffer(docxBytes);
  assert.ok(extracted.includes('BAB I. ANALISIS KARAKTERISTIK'));
  assert.ok(extracted.includes(DEFAULT_SCHOOL.name));
  assert.ok(extracted.includes('1.4 Implikasi terhadap Pengembangan Kurikulum Sekolah'));

  const storage = createMemoryStorage();
  const ok = savePersistedUnifiedReportDigest(
    DEFAULT_SCHOOL.npsn,
    { characteristicsSummary: report.characteristicsDigestForKsp },
    storage
  );
  assert.equal(ok, true);
  const loaded = loadPersistedUnifiedReportDigest(DEFAULT_SCHOOL.npsn, storage);
  assert.equal(loaded?.characteristicsSummary, report.characteristicsDigestForKsp);
});
