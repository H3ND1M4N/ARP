import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDeterministicRootCauseAnalysis } from './aiRootCauseFallback';

test('buildDeterministicRootCauseAnalysis reflects active school, lowest SNP, Rapor indicators, and ARKAS 4.3.2', () => {
  const output = buildDeterministicRootCauseAnalysis({
    schoolName: 'SD NEGERI TULUNGREJO 01',
    npsn: '20536912',
    snpScores: [
      { code: 'SARPRAS', name: 'Standar Sarana Prasarana', score: 61.5 },
      { code: 'SKL', name: 'Standar Kompetensi Lulusan', score: 85.2 },
    ],
    raporPendidikan: [
      { code: 'A.1', name: 'Kemampuan Literasi', score: 82.0 },
      { code: 'A.2', name: 'Kemampuan Numerasi', score: 63.4 },
    ],
    userQuery: 'Analisis akar masalah numerasi dan sarpras',
  });

  assert.match(output, /SD NEGERI TULUNGREJO 01/);
  assert.match(output, /20536912/);
  assert.match(output, /61\.5/);
  assert.match(output, /A\.2 Kemampuan Numerasi/);
  assert.match(output, /ARKAS 4\.3\.2/);
  assert.match(output, /NON-ARKAS/);
  assert.match(output, /INSPIRASI BENTUK KEGIATAN \(PENDEKATAN KURIKULUM MERDEKA DEEP LEARNING\)/);
  assert.match(output, /Budaya Sekolah Aman, Nyaman & Ramah Anak/);
  assert.match(output, /berkesadaran, bermakna, dan menggembirakan/);
});
