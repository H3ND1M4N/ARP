import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import {
  DEFAULT_RAPOR_INDICATORS,
  DEFAULT_SCHOOL,
  DEFAULT_SNP_STANDARDS,
} from '../data/simantapData';
import {
  convertRkjmYear1ToRktItems,
  createRkjmDocxBuffer,
  createRkjmExcelBuffer,
  generateRkjmFromSchoolData,
  loadPersistedRkjmPlan,
  savePersistedRkjmPlan,
} from './rkjmGenerator';

describe('rkjmGenerator (Rencana Kerja Jangka Menengah 4 Tahun)', () => {
  it('generates a complete 4-year RKJM covering all 8 SNP with monotonic annual target progression', () => {
    const plan = generateRkjmFromSchoolData(
      DEFAULT_SCHOOL,
      DEFAULT_SNP_STANDARDS,
      DEFAULT_RAPOR_INDICATORS,
      2026
    );

    assert.equal(plan.periodLabel, '2026–2030');
    assert.equal(plan.npsn, DEFAULT_SCHOOL.npsn);
    assert.ok(plan.items.length >= 8);

    // Lowest SNP (SARPRAS 62.4) should come first as top strategic priority
    assert.equal(plan.items[0].snpCode, 'SARPRAS');

    for (const item of plan.items) {
      assert.ok(item.targetTahun1 >= item.skorAwal);
      assert.ok(item.targetTahun2 >= item.targetTahun1);
      assert.ok(item.targetTahun3 >= item.targetTahun2);
      assert.ok(item.targetTahun4 >= item.targetTahun3);
      assert.ok(item.kegiatanTahun1.length > 10);
      assert.ok(item.kegiatanTahun4.length > 10);
    }
  });

  it('converts RKJM Year-1 programs cleanly into 1-year RKT action items', () => {
    const plan = generateRkjmFromSchoolData(
      DEFAULT_SCHOOL,
      DEFAULT_SNP_STANDARDS,
      DEFAULT_RAPOR_INDICATORS,
      2026
    );
    const rktItems = convertRkjmYear1ToRktItems(plan, DEFAULT_RAPOR_INDICATORS, DEFAULT_SCHOOL);

    assert.equal(rktItems.length, plan.items.length);
    assert.ok(rktItems.some((it) => it.isNonArkas && it.estimatedBudget === 0));
    assert.ok(rktItems.some((it) => !it.isNonArkas && it.estimatedBudget > 0));
  });

  it('exports valid .xlsx workbook and .docx archive containing school RKJM data', async () => {
    const plan = generateRkjmFromSchoolData(
      DEFAULT_SCHOOL,
      DEFAULT_SNP_STANDARDS,
      DEFAULT_RAPOR_INDICATORS,
      2026
    );

    const xlsxBytes = await createRkjmExcelBuffer(plan, DEFAULT_SCHOOL);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsxBytes.buffer as ArrayBuffer);
    const ws = wb.worksheets[0];
    assert.ok(ws);
    assert.match(String(ws.getCell('A1').value), /RKJM 4 TAHUN/i);
    assert.ok(ws.rowCount >= plan.items.length + 3);

    const docxBytes = await createRkjmDocxBuffer(plan, DEFAULT_SCHOOL);
    const zip = await JSZip.loadAsync(docxBytes);
    const docXml = await zip.file('word/document.xml')?.async('string');
    assert.ok(docXml && docXml.includes(DEFAULT_SCHOOL.name));
    assert.ok(docXml && docXml.includes('RKJM 4 TAHUN'));
  });

  it('persists and restores RKJM plan per NPSN in storage', () => {
    const mem = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
    };

    const plan = generateRkjmFromSchoolData(
      DEFAULT_SCHOOL,
      DEFAULT_SNP_STANDARDS,
      DEFAULT_RAPOR_INDICATORS,
      2026
    );
    const saved = savePersistedRkjmPlan(plan, mockStorage);
    assert.equal(saved, true);

    const loaded = loadPersistedRkjmPlan(DEFAULT_SCHOOL.npsn, mockStorage);
    assert.ok(loaded);
    assert.equal(loaded.items.length, plan.items.length);
    assert.equal(loaded.periodLabel, '2026–2030');
  });
});
