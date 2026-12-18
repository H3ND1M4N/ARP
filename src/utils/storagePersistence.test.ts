import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SCHOOL,
  DEFAULT_SNP_STANDARDS,
  DEFAULT_RAPOR_INDICATORS,
  DEFAULT_ARKAS_PROGRAMS,
  DEFAULT_RKT_DOCUMENTS,
} from '../data/simantapData';
import { generateRktFromRapor } from './petaMutuMath';
import {
  loadPersistedAppState,
  savePersistedAppState,
  loadPersistedRaporUploadState,
  savePersistedRaporUploadState,
  StorageLike,
  PersistedUploadHistoryItem,
} from './storagePersistence';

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

test('savePersistedAppState and loadPersistedAppState preserve uploaded Rapor school & indicators across reloads', () => {
  const storage = createMemoryStorage();
  const defaults = {
    currentSchool: DEFAULT_SCHOOL,
    snpStandards: DEFAULT_SNP_STANDARDS,
    raporIndicators: DEFAULT_RAPOR_INDICATORS,
    arkasPrograms: DEFAULT_ARKAS_PROGRAMS,
    rktDocuments: DEFAULT_RKT_DOCUMENTS,
    rktItems: generateRktFromRapor(DEFAULT_RAPOR_INDICATORS, DEFAULT_SCHOOL, '2026/2027').items,
    selectedYear: '2026' as const,
    activeTab: 'peta-mutu' as const,
    mutuSubView: 'snp' as const,
    analysisSubView: 'ai-choice' as const,
    anggaranSubView: 'arkas' as const,
    rktSubView: 'generator' as const,
  };

  const uploadedSchool = {
    ...DEFAULT_SCHOOL,
    npsn: '20536850',
    name: 'SD NEGERI SISIR 03 BATU',
    district: 'Kec. Batu',
  };
  const uploadedIndicators = DEFAULT_RAPOR_INDICATORS.map((ind) =>
    ind.code === 'A.2' ? { ...ind, score: 88.8, label: 'Baik' as const } : ind
  );

  const ok = savePersistedAppState(
    {
      ...defaults,
      currentSchool: uploadedSchool,
      raporIndicators: uploadedIndicators,
      activeTab: 'upload-rapor',
    },
    storage
  );
  assert.equal(ok, true);

  const restored = loadPersistedAppState(defaults, storage);
  assert.equal(restored.currentSchool.npsn, '20536850');
  assert.equal(restored.currentSchool.name, 'SD NEGERI SISIR 03 BATU');
  assert.equal(restored.raporIndicators.find((i) => i.code === 'A.2')?.score, 88.8);
  assert.equal(restored.activeTab, 'upload-rapor');
});

test('loadPersistedAppState falls back safely on corrupted JSON and migrates legacy tab names', () => {
  const storage = createMemoryStorage();
  storage.setItem('arp_persisted_rapor_state_v1', '{invalid-json');
  const defaults = {
    currentSchool: DEFAULT_SCHOOL,
    snpStandards: DEFAULT_SNP_STANDARDS,
    raporIndicators: DEFAULT_RAPOR_INDICATORS,
    arkasPrograms: DEFAULT_ARKAS_PROGRAMS,
    rktDocuments: DEFAULT_RKT_DOCUMENTS,
    rktItems: generateRktFromRapor(DEFAULT_RAPOR_INDICATORS, DEFAULT_SCHOOL, '2026/2027').items,
    selectedYear: '2026' as const,
    activeTab: 'peta-mutu' as const,
    mutuSubView: 'snp' as const,
    analysisSubView: 'ai-choice' as const,
    anggaranSubView: 'arkas' as const,
    rktSubView: 'generator' as const,
  };

  const restored = loadPersistedAppState(defaults, storage);
  assert.equal(restored.currentSchool.npsn, DEFAULT_SCHOOL.npsn);
  assert.equal(restored.raporIndicators.length, DEFAULT_RAPOR_INDICATORS.length);

  // Legacy 'soar' tab migrates cleanly to unified 'analisis' tab
  storage.setItem(
    'arp_persisted_rapor_state_v1',
    JSON.stringify({ ...defaults, activeTab: 'soar' })
  );
  const migratedSoar = loadPersistedAppState(defaults, storage);
  assert.equal(migratedSoar.activeTab, 'analisis');
  assert.equal(migratedSoar.analysisSubView, 'matrices');

  // Legacy 'rapor' -> 'peta-mutu' + 'rapor'
  storage.setItem(
    'arp_persisted_rapor_state_v1',
    JSON.stringify({ ...defaults, activeTab: 'rapor' })
  );
  const migratedRapor = loadPersistedAppState(defaults, storage);
  assert.equal(migratedRapor.activeTab, 'peta-mutu');
  assert.equal(migratedRapor.mutuSubView, 'rapor');

  // Legacy 'penyesuaian-anggaran' -> 'anggaran' + 'penyesuaian'
  storage.setItem(
    'arp_persisted_rapor_state_v1',
    JSON.stringify({ ...defaults, activeTab: 'penyesuaian-anggaran' })
  );
  const migratedBudget = loadPersistedAppState(defaults, storage);
  assert.equal(migratedBudget.activeTab, 'anggaran');
  assert.equal(migratedBudget.anggaranSubView, 'penyesuaian');

  // Legacy 'rkt-output' -> 'rkt' + 'output'
  storage.setItem(
    'arp_persisted_rapor_state_v1',
    JSON.stringify({ ...defaults, activeTab: 'rkt-output' })
  );
  const migratedRktOut = loadPersistedAppState(defaults, storage);
  assert.equal(migratedRktOut.activeTab, 'rkt');
  assert.equal(migratedRktOut.rktSubView, 'output');

  // Removed 'kurikulum' tab -> migrates safely to 'analisis'
  storage.setItem(
    'arp_persisted_rapor_state_v1',
    JSON.stringify({ ...defaults, activeTab: 'kurikulum' })
  );
  const migratedKurikulum = loadPersistedAppState(defaults, storage);
  assert.equal(migratedKurikulum.activeTab, 'analisis');
});

test('savePersistedRaporUploadState and loadPersistedRaporUploadState preserve upload history and pending preview across reloads', () => {
  const storage = createMemoryStorage();
  const initialHistory: PersistedUploadHistoryItem[] = [
    {
      id: 'hist-init',
      filename: 'default.xlsx',
      schoolLabel: 'Default',
      releaseYear: '2025/2026',
      uploadDate: '24 Agustus 2025',
      uploadedBy: 'Pengguna ARP',
      fileSize: '1.8 MB',
      status: 'Tersinkronisasi',
      summaryDelta: '+3.2 Rata-rata SPM',
    },
  ];

  const updatedHistory: PersistedUploadHistoryItem[] = [
    {
      id: 'hist-new',
      filename: 'Rapor_20536912.xlsx',
      schoolLabel: 'SD NEGERI TULUNGREJO 01 (20536912)',
      releaseYear: '2026/2027 (Rilis Terbaru)',
      uploadDate: 'Hari ini',
      uploadedBy: 'Pengguna ARP',
      fileSize: '0.45 MB',
      status: 'Tersinkronisasi',
      summaryDelta: '+5.1 Rata-rata SPM',
    },
    { ...initialHistory[0], status: 'Arsip' },
  ];

  const ok = savePersistedRaporUploadState(
    {
      uploadHistory: updatedHistory,
      selectedReleaseYear: '2026/2027 (Rilis Terbaru)',
      pendingFileMeta: { name: 'Rapor_Pending_20536855.xlsx', size: 20480 },
      pendingPreviewSchool: {
        npsn: '20536855',
        name: 'SD NEGERI TEMAS 01',
        level: 'SD',
        status: 'Negeri',
        address: 'Jl. Temas',
        district: 'Kec. Batu',
        city: 'Kota Batu',
        province: 'Provinsi Jawa Timur',
      },
      pendingPreviewData: DEFAULT_RAPOR_INDICATORS,
    },
    storage
  );
  assert.equal(ok, true);

  const restored = loadPersistedRaporUploadState(initialHistory, storage);
  assert.equal(restored.uploadHistory.length, 2);
  assert.equal(restored.uploadHistory[0].filename, 'Rapor_20536912.xlsx');
  assert.equal(restored.pendingFileMeta?.name, 'Rapor_Pending_20536855.xlsx');
  assert.equal(restored.pendingPreviewSchool?.npsn, '20536855');
  assert.equal(restored.pendingPreviewData?.length, DEFAULT_RAPOR_INDICATORS.length);
});
