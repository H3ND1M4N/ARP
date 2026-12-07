import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SCHOOL,
  DEFAULT_SNP_STANDARDS,
  DEFAULT_RAPOR_INDICATORS,
} from '../data/simantapData';
import { buildDynamicRootCauses } from './rootCauseDynamic';

test('buildDynamicRootCauses builds tailored root-cause trees from active school and lowest indicators', () => {
  const school = {
    ...DEFAULT_SCHOOL,
    name: 'SD NEGERI TULUNGREJO 01',
    classesCount: 9,
    teachersCount: 16,
  };

  const indicators = DEFAULT_RAPOR_INDICATORS.map((ind) => {
    if (ind.code === 'D.10') return { ...ind, score: 52.5, label: 'Kurang' as const };
    if (ind.code === 'A.2') return { ...ind, score: 84.0, label: 'Baik' as const };
    return ind;
  });

  const result = buildDynamicRootCauses(school, DEFAULT_SNP_STANDARDS, indicators);
  assert.ok(result.length >= 1);
  assert.ok(result[0].issueIndicator.includes('D.10'));
  assert.equal(result[0].currentScore, 52.5);
  assert.equal(result[0].rootCauses.length, 3);
  assert.ok(result[0].rootCauses[0].description.includes('SD NEGERI TULUNGREJO 01'));
  assert.ok(result[0].rootCauses[2].factor.includes('16 Pendidik'));
});
