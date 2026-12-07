import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SCHOOL,
  DEFAULT_SNP_STANDARDS,
  DEFAULT_RAPOR_INDICATORS,
} from '../data/simantapData';
import {
  buildKurikulumFromRapor,
  curriculumStructureToRktItem,
  formatKspDocumentText,
  loadPersistedKspEdits,
  savePersistedKspEdits,
} from './kurikulumPbd';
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

test('buildKurikulumFromRapor generates dynamic KSP blueprint tailored to uploaded school & lowest indicator', () => {
  const customSchool = {
    ...DEFAULT_SCHOOL,
    npsn: '20536999',
    name: 'SD NEGERI PERCONTOHAN BATU',
    studentsCount: 210,
    classesCount: 7,
    teachersCount: 14,
  };
  const customIndicators = DEFAULT_RAPOR_INDICATORS.map((ind) =>
    ind.code === 'A.1' ? { ...ind, score: 54.2, label: 'Kurang' as const } : ind
  );

  const blueprint = buildKurikulumFromRapor(
    customSchool,
    DEFAULT_SNP_STANDARDS,
    customIndicators,
    '2026/2027'
  );

  assert.equal(blueprint.schoolName, 'SD NEGERI PERCONTOHAN BATU');
  assert.equal(blueprint.npsn, '20536999');
  assert.ok(blueprint.characteristicsSummary.includes('210 peserta didik'));
  assert.ok(blueprint.characteristicsSummary.includes('A.1 Kemampuan Literasi'));
  assert.equal(blueprint.learningStructures.length, 4);
  assert.equal(blueprint.supervisionPlan.length, 4);
  assert.ok(
    blueprint.learningStructures.some((s) => s.pillar === 'Intrakurikuler') &&
      blueprint.learningStructures.some((s) => s.pillar === 'Kokurikuler (Projek Profil)') &&
      blueprint.learningStructures.some((s) => s.pillar === 'Ekstrakurikuler & Budaya Sekolah')
  );
});

test('curriculumStructureToRktItem produces valid RktActionItem honoring ARKAS and Non-ARKAS Rp 0 rules', () => {
  const blueprint = buildKurikulumFromRapor(
    DEFAULT_SCHOOL,
    DEFAULT_SNP_STANDARDS,
    DEFAULT_RAPOR_INDICATORS
  );

  const arkasStruct = blueprint.learningStructures.find((s) => s.fundingType === 'ARKAS 4.3.2');
  const nonArkasStruct = blueprint.learningStructures.find((s) => s.fundingType === 'Non-ARKAS (Rp 0)');
  assert.ok(arkasStruct);
  assert.ok(nonArkasStruct);

  const rktPaid = curriculumStructureToRktItem(arkasStruct!, DEFAULT_RAPOR_INDICATORS);
  assert.equal(rktPaid.isNonArkas, false);
  assert.ok(rktPaid.estimatedBudget > 0);
  assert.equal(rktPaid.fundingSource, 'BOS Reguler');

  const rktFree = curriculumStructureToRktItem(nonArkasStruct!, DEFAULT_RAPOR_INDICATORS);
  assert.equal(rktFree.isNonArkas, true);
  assert.equal(rktFree.estimatedBudget, 0);
  assert.equal(rktFree.fundingSource, 'Non-Biaya');
  assert.equal(rktFree.arkasCode, 'NON-ARKAS');
});

test('savePersistedKspEdits, loadPersistedKspEdits & formatKspDocumentText preserve per-NPSN curriculum edits', () => {
  const storage = createMemoryStorage();
  const blueprint = buildKurikulumFromRapor(
    DEFAULT_SCHOOL,
    DEFAULT_SNP_STANDARDS,
    DEFAULT_RAPOR_INDICATORS
  );

  const saved = savePersistedKspEdits(
    {
      npsn: DEFAULT_SCHOOL.npsn,
      vision: 'Visi Baru Sekolah Ramah Anak',
      missionsText: '1. Misi Utama\n2. Misi Kedua',
      goalsText: '1. Tujuan Jelas',
      syncedActionIds: ['ksp-intra-numerasi'],
    },
    storage
  );
  assert.equal(saved, true);

  const loaded = loadPersistedKspEdits(DEFAULT_SCHOOL.npsn, storage);
  assert.ok(loaded);
  assert.equal(loaded?.vision, 'Visi Baru Sekolah Ramah Anak');
  assert.deepEqual(loaded?.syncedActionIds, ['ksp-intra-numerasi']);

  const txt = formatKspDocumentText(
    blueprint,
    DEFAULT_SCHOOL,
    loaded!.vision,
    loaded!.missionsText,
    loaded!.goalsText
  );
  assert.ok(txt.includes('DOKUMEN KERANGKA KURIKULUM SATUAN PENDIDIKAN'));
  assert.ok(txt.includes('Visi Baru Sekolah Ramah Anak'));
  assert.ok(txt.includes(DEFAULT_SCHOOL.name));
});
