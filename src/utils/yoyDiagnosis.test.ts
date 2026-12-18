import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_RAPOR_INDICATORS,
  DEFAULT_SCHOOL,
  DEFAULT_SNP_STANDARDS,
  RaporIndicator,
} from '../data/simantapData';
import {
  buildRktActionFromDiagnosis,
  buildYoyComparisonSummary,
} from './yoyDiagnosis';

describe('yoyDiagnosis (Perbandingan Tahun Kemarin vs Terbaru, Penyebab & Solusi)', () => {
  it('computes exact Year-over-Year previousScore, diff, causes, and solutions on default indicators', () => {
    const summary = buildYoyComparisonSummary(DEFAULT_RAPOR_INDICATORS, DEFAULT_SNP_STANDARDS);

    assert.equal(summary.totalIndicators, DEFAULT_RAPOR_INDICATORS.length);
    assert.ok(summary.averagePreviousScore !== null);
    assert.ok(summary.averageDiff !== null && summary.averageDiff > 0);

    const a2 = summary.diagnoses.find((d) => d.code === 'A.2');
    assert.ok(a2);
    assert.equal(a2.currentScore, 62.1);
    assert.equal(a2.previousScore, 60.7);
    assert.equal(a2.diff, 1.4);
    assert.equal(a2.status, 'Stagnan');
    assert.match(a2.apaPenyebabnya, /numerasi/i);
    assert.match(a2.langkahNonArkas, /Kombel|Rp 0/i);
    assert.equal(a2.arkasCode, '03.03.02');
  });

  it('prioritizes declining uploaded indicators and derives previousScore from delta when missing', () => {
    const uploadedIndicators: RaporIndicator[] = [
      {
        code: 'A.1',
        name: 'Kemampuan Literasi',
        score: 71.0,
        label: 'Baik',
        trend: 'Menurun',
        delta: '-6.5',
        color: '#dc2626',
        definition: 'Tes literasi',
        priorityOrder: 1,
      },
      {
        code: 'A.2',
        name: 'Kemampuan Numerasi',
        score: 54.0,
        previousScore: 59.2,
        label: 'Kurang',
        trend: 'Menurun',
        delta: '-5.2',
        color: '#dc2626',
        definition: 'Tes numerasi',
        priorityOrder: 1,
      },
      {
        code: 'D.4',
        name: 'Iklim Keamanan Satuan Pendidikan',
        score: 90.0,
        previousScore: 86.0,
        label: 'Baik',
        trend: 'Meningkat',
        delta: '+4.0',
        color: '#16a34a',
        definition: 'Tes keamanan',
        priorityOrder: 5,
      },
    ];

    const summary = buildYoyComparisonSummary(uploadedIndicators, DEFAULT_SNP_STANDARDS);
    assert.equal(summary.menurunCount, 2);
    assert.equal(summary.meningkatCount, 1);

    const a1 = summary.diagnoses.find((d) => d.code === 'A.1');
    assert.ok(a1);
    assert.equal(a1.previousScore, 77.5);
    assert.equal(a1.diff, -6.5);
    assert.equal(a1.status, 'Menurun');
    assert.match(a1.apaPenyebabnya, /turun 6\.5 poin/i);

    assert.equal(summary.topUrgentFixes[0].code, 'A.2');
  });

  it('builds valid paid ARKAS and zero-cost Non-ARKAS RKT action items from a diagnosis', () => {
    const summary = buildYoyComparisonSummary(DEFAULT_RAPOR_INDICATORS, DEFAULT_SNP_STANDARDS);
    const a2 = summary.diagnoses.find((d) => d.code === 'A.2')!;

    const paidRkt = buildRktActionFromDiagnosis(a2, DEFAULT_SCHOOL, false);
    assert.equal(paidRkt.arkasCode, '03.03.02');
    assert.ok(paidRkt.estimatedBudget > 0);
    assert.equal(paidRkt.fundingSource, 'BOS Reguler');

    const freeRkt = buildRktActionFromDiagnosis(a2, DEFAULT_SCHOOL, true);
    assert.equal(freeRkt.arkasCode, 'NON-ARKAS');
    assert.equal(freeRkt.estimatedBudget, 0);
    assert.equal(freeRkt.fundingSource, 'Non-Biaya');
    assert.equal(freeRkt.isNonArkas, true);
  });
});
