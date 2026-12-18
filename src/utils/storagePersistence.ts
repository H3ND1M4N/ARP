import {
  ArkasRecommendation,
  RaporIndicator,
  RktDocument,
  SchoolProfile,
  SnpStandardData,
} from '../data/simantapData';
import { RktActionItem } from './petaMutuMath';

export const ARP_APP_STATE_STORAGE_KEY = 'arp_persisted_rapor_state_v1';
export const ARP_RAPOR_UPLOAD_STORAGE_KEY = 'arp_persisted_rapor_upload_v1';

export type PersistedActiveTab =
  | 'dashboard'
  | 'upload-rapor'
  | 'peta-mutu'
  | 'analisis'
  | 'rkjm'
  | 'anggaran'
  | 'rkt';

export interface PersistedAppState {
  currentSchool: SchoolProfile;
  snpStandards: SnpStandardData[];
  raporIndicators: RaporIndicator[];
  arkasPrograms: ArkasRecommendation[];
  rktDocuments: RktDocument[];
  rktItems: RktActionItem[];
  selectedYear: '2026' | '2025' | '2024';
  activeTab: PersistedActiveTab;
  mutuSubView?: 'snp' | 'rapor' | 'yoy';
  analysisSubView?: 'ai-choice' | 'matrices' | 'rootcause' | 'ai-thinking';
  anggaranSubView?: 'arkas' | 'penyesuaian';
  rktSubView: 'generator' | 'output' | 'upload';
  updatedAt: string;
}

export interface PersistedUploadHistoryItem {
  id: string;
  filename: string;
  schoolLabel: string;
  releaseYear: string;
  uploadDate: string;
  uploadedBy: string;
  fileSize: string;
  status: 'Tersinkronisasi' | 'Arsip';
  summaryDelta: string;
}

export interface PersistedRaporSchoolPayload {
  npsn: string;
  name: string;
  level: string;
  status: 'Negeri' | 'Swasta';
  address: string;
  district: string;
  city: string;
  province: string;
}

export interface PersistedRaporUploadState {
  uploadHistory: PersistedUploadHistoryItem[];
  selectedReleaseYear: string;
  pendingFileMeta: { name: string; size: number } | null;
  pendingPreviewSchool: PersistedRaporSchoolPayload | null;
  pendingPreviewData: RaporIndicator[] | null;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

function getBrowserStorage(override?: StorageLike | null): StorageLike | null {
  if (override !== undefined) return override;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadPersistedAppState(
  defaults: Omit<PersistedAppState, 'updatedAt'>,
  storage?: StorageLike | null
): PersistedAppState {
  const store = getBrowserStorage(storage);
  if (!store) {
    return { ...defaults, updatedAt: new Date().toISOString() };
  }

  try {
    const raw = store.getItem(ARP_APP_STATE_STORAGE_KEY);
    if (!raw) {
      return { ...defaults, updatedAt: new Date().toISOString() };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    if (!parsed || typeof parsed !== 'object') {
      return { ...defaults, updatedAt: new Date().toISOString() };
    }

    const validSchool =
      parsed.currentSchool && typeof parsed.currentSchool.npsn === 'string'
        ? { ...defaults.currentSchool, ...parsed.currentSchool }
        : defaults.currentSchool;

    const validStandards =
      Array.isArray(parsed.snpStandards) && parsed.snpStandards.length > 0
        ? parsed.snpStandards
        : defaults.snpStandards;

    const validIndicators =
      Array.isArray(parsed.raporIndicators) && parsed.raporIndicators.length > 0
        ? parsed.raporIndicators
        : defaults.raporIndicators;

    const validPrograms =
      Array.isArray(parsed.arkasPrograms) && parsed.arkasPrograms.length > 0
        ? parsed.arkasPrograms
        : defaults.arkasPrograms;

    const validDocs =
      Array.isArray(parsed.rktDocuments) && parsed.rktDocuments.length > 0
        ? parsed.rktDocuments
        : defaults.rktDocuments;

    const validRktItems =
      Array.isArray(parsed.rktItems) && parsed.rktItems.length > 0
        ? parsed.rktItems
        : defaults.rktItems;

    const validYear =
      parsed.selectedYear === '2026' || parsed.selectedYear === '2025' || parsed.selectedYear === '2024'
        ? parsed.selectedYear
        : defaults.selectedYear;

    let migratedRktSubView: PersistedAppState['rktSubView'] =
      parsed.rktSubView === 'generator' || parsed.rktSubView === 'output' || parsed.rktSubView === 'upload'
        ? parsed.rktSubView
        : defaults.rktSubView;

    let migratedMutuSubView: PersistedAppState['mutuSubView'] =
      parsed.mutuSubView === 'snp' || parsed.mutuSubView === 'rapor' || parsed.mutuSubView === 'yoy'
        ? parsed.mutuSubView
        : defaults.mutuSubView || 'snp';

    let migratedAnggaranSubView: PersistedAppState['anggaranSubView'] =
      parsed.anggaranSubView === 'arkas' || parsed.anggaranSubView === 'penyesuaian'
        ? parsed.anggaranSubView
        : defaults.anggaranSubView || 'arkas';

    let migratedAnalysisSubView: PersistedAppState['analysisSubView'] =
      parsed.analysisSubView === 'ai-choice' ||
      parsed.analysisSubView === 'matrices' ||
      parsed.analysisSubView === 'rootcause' ||
      parsed.analysisSubView === 'ai-thinking'
        ? parsed.analysisSubView
        : defaults.analysisSubView || 'ai-choice';

    const allowedTabs = new Set<PersistedActiveTab>([
      'dashboard',
      'upload-rapor',
      'peta-mutu',
      'analisis',
      'rkjm',
      'anggaran',
      'rkt',
    ]);

    let validTab: PersistedActiveTab = defaults.activeTab;
    const rawTab = typeof parsed.activeTab === 'string' ? (parsed.activeTab as string) : undefined;

    if (rawTab) {
      if (allowedTabs.has(rawTab as PersistedActiveTab)) {
        validTab = rawTab as PersistedActiveTab;
      } else if (rawTab === 'kurikulum') {
        validTab = 'analisis';
      } else if (rawTab === 'snp') {
        validTab = 'peta-mutu';
        migratedMutuSubView = 'snp';
      } else if (rawTab === 'rapor') {
        validTab = 'peta-mutu';
        migratedMutuSubView = 'rapor';
      } else if (rawTab === 'arkas') {
        validTab = 'anggaran';
        migratedAnggaranSubView = 'arkas';
      } else if (rawTab === 'penyesuaian-anggaran') {
        validTab = 'anggaran';
        migratedAnggaranSubView = 'penyesuaian';
      } else if (rawTab === 'rkt-output') {
        validTab = 'rkt';
        migratedRktSubView = 'output';
      } else if (rawTab === 'rootcause') {
        validTab = 'analisis';
        migratedAnalysisSubView = 'rootcause';
      } else if (rawTab === 'soar') {
        validTab = 'analisis';
        migratedAnalysisSubView = 'matrices';
      } else if (rawTab === 'ai-thinking') {
        validTab = 'analisis';
        migratedAnalysisSubView = 'ai-thinking';
      }
    }

    return {
      currentSchool: validSchool,
      snpStandards: validStandards,
      raporIndicators: validIndicators,
      arkasPrograms: validPrograms,
      rktDocuments: validDocs,
      rktItems: validRktItems,
      selectedYear: validYear,
      activeTab: validTab,
      mutuSubView: migratedMutuSubView,
      analysisSubView: migratedAnalysisSubView,
      anggaranSubView: migratedAnggaranSubView,
      rktSubView: migratedRktSubView,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return { ...defaults, updatedAt: new Date().toISOString() };
  }
}

export function savePersistedAppState(
  state: Omit<PersistedAppState, 'updatedAt'>,
  storage?: StorageLike | null
): boolean {
  const store = getBrowserStorage(storage);
  if (!store) return false;

  try {
    const payload: PersistedAppState = {
      ...state,
      updatedAt: new Date().toISOString(),
    };
    store.setItem(ARP_APP_STATE_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadPersistedRaporUploadState(
  defaultHistory: PersistedUploadHistoryItem[],
  storage?: StorageLike | null
): PersistedRaporUploadState {
  const fallback: PersistedRaporUploadState = {
    uploadHistory: defaultHistory,
    selectedReleaseYear: '2026/2027 (Rilis Terbaru)',
    pendingFileMeta: null,
    pendingPreviewSchool: null,
    pendingPreviewData: null,
  };

  const store = getBrowserStorage(storage);
  if (!store) return fallback;

  try {
    const raw = store.getItem(ARP_RAPOR_UPLOAD_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedRaporUploadState>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    return {
      uploadHistory:
        Array.isArray(parsed.uploadHistory) && parsed.uploadHistory.length > 0
          ? parsed.uploadHistory
          : defaultHistory,
      selectedReleaseYear:
        typeof parsed.selectedReleaseYear === 'string' && parsed.selectedReleaseYear
          ? parsed.selectedReleaseYear
          : fallback.selectedReleaseYear,
      pendingFileMeta:
        parsed.pendingFileMeta && typeof parsed.pendingFileMeta.name === 'string'
          ? {
              name: parsed.pendingFileMeta.name,
              size: Number(parsed.pendingFileMeta.size) || 0,
            }
          : null,
      pendingPreviewSchool:
        parsed.pendingPreviewSchool && typeof parsed.pendingPreviewSchool.npsn === 'string'
          ? parsed.pendingPreviewSchool
          : null,
      pendingPreviewData:
        Array.isArray(parsed.pendingPreviewData) && parsed.pendingPreviewData.length > 0
          ? parsed.pendingPreviewData
          : null,
    };
  } catch {
    return fallback;
  }
}

export function savePersistedRaporUploadState(
  state: PersistedRaporUploadState,
  storage?: StorageLike | null
): boolean {
  const store = getBrowserStorage(storage);
  if (!store) return false;

  try {
    store.setItem(ARP_RAPOR_UPLOAD_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
