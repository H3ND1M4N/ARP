import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { parseRaporFileBuffer } from './raporFileParser';

function toArrayBuffer(u8: Uint8Array | Buffer): ArrayBuffer {
  const copy = new Uint8Array(u8.byteLength);
  copy.set(u8);
  return copy.buffer;
}

test('parseRaporFileBuffer parses standard .xlsx with richText, formula, percentage, and colon-separated metadata', async () => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('1. Laporan Rapor');
  ws.addRow(['NPSN', ':', '20536912']);
  ws.addRow(['Nama Satuan Pendidikan', ':', 'SD Negeri Tulungrejo 01']);
  ws.addRow(['Kecamatan', ':', 'Bumiaji']);
  ws.addRow(['A.1', { richText: [{ text: 'Kemampuan ' }, { text: 'Literasi' }] }, '81.5%']);
  ws.addRow(['A.2', 'Kemampuan Numerasi', { formula: '70+2.4', result: 72.4 }]);
  ws.addRow(['A.3', 'Karakter Peserta Didik', 84.0]);
  ws.addRow(['D.1', 'Kualitas Pembelajaran', 77.5]);
  ws.addRow(['D.4', 'Iklim Keamanan Satuan Pendidikan', 91.2]);

  const buf = await wb.xlsx.writeBuffer();
  const result = await parseRaporFileBuffer(toArrayBuffer(new Uint8Array(buf)), 'Rapor_Pendidikan_2026.xlsx');

  assert.equal(result.schoolInfo.npsn, '20536912');
  assert.equal(result.schoolInfo.name, 'SD NEGERI TULUNGREJO 01');
  assert.equal(result.schoolInfo.district, 'Bumiaji');
  assert.equal(result.indicators.length, 5);
  assert.equal(result.indicators.find((i) => i.code === 'A.1')?.score, 81.5);
  assert.equal(result.indicators.find((i) => i.code === 'A.2')?.score, 72.4);
});

test('parseRaporFileBuffer recovers via JSZip XML engine even when Content_Types/styles/rels are malformed', async () => {
  const zip = new JSZip();
  zip.file('[Content_Types].xml', '<InvalidBrokenContentTypes/>');
  zip.file('xl/styles.xml', '<BrokenStyles');
  zip.file(
    'xl/sharedStrings.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
    <sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
      <si><t>NPSN</t></si>
      <si><t>20536855</t></si>
      <si><t>Nama Sekolah</t></si>
      <si><t>SD NEGERI TEMAS 01</t></si>
      <si><t>A.1</t></si>
      <si><r><t>Kemampuan </t></r><r><t>Literasi</t></r></si>
      <si><t>A.2</t></si>
      <si><t>Kemampuan Numerasi</t></si>
      <si><t>A.3</t></si>
      <si><t>D.1</t></si>
      <si><t>D.4</t></si>
    </sst>`
  );
  zip.file(
    'xl/worksheets/sheet1.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
    <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
      <dimension ref="A1:XFD10"/>
      <sheetData>
        <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row>
        <row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" t="s"><v>3</v></c></row>
        <row r="3"><c r="A3" t="s"><v>4</v></c><c r="B3" t="s"><v>5</v></c><c r="C3"><v>82.5</v></c></row>
        <row r="4"><c r="A4" t="s"><v>6</v></c><c r="B4" t="s"><v>7</v></c><c r="C4"><v>70.1</v></c></row>
        <row r="5"><c r="A5" t="s"><v>8</v></c><c r="B5" t="inlineStr"><is><t>Karakter</t></is></c><c r="C5"><v>84.0</v></c></row>
        <row r="6"><c r="A6" t="s"><v>9</v></c><c r="B6" t="inlineStr"><is><t>Kualitas Pembelajaran</t></is></c><c r="C6"><v>79.0</v></c></row>
        <row r="7"><c r="A7" t="s"><v>10</v></c><c r="B7" t="inlineStr"><is><t>Iklim Keamanan</t></is></c><c r="C7"><v>89.5</v></c></row>
      </sheetData>
    </worksheet>`
  );

  const bytes = await zip.generateAsync({ type: 'uint8array' });
  const result = await parseRaporFileBuffer(toArrayBuffer(bytes), 'Rapor_BrokenMeta.xlsx');

  assert.equal(result.parserUsed, 'jszip-xml');
  assert.equal(result.schoolInfo.npsn, '20536855');
  assert.equal(result.schoolInfo.name, 'SD NEGERI TEMAS 01');
  assert.equal(result.indicators.length, 5);
  assert.equal(result.indicators.find((i) => i.code === 'A.2')?.score, 70.1);
});

test('parseRaporFileBuffer parses HTML table saved with .xlsx extension (government portal export quirk)', async () => {
  const html = `
    <html><body>
      <table>
        <tr><td>NPSN</td><td>20536850</td></tr>
        <tr><td>Nama Sekolah</td><td>SDN SISIR 03</td></tr>
        <tr><td>A.1</td><td>Kemampuan Literasi</td><td>83.2</td></tr>
        <tr><td>A.2</td><td>Kemampuan Numerasi</td><td>71.4</td></tr>
        <tr><td>A.3</td><td>Karakter</td><td>85.0</td></tr>
        <tr><td>D.1</td><td>Kualitas Pembelajaran</td><td>78.0</td></tr>
        <tr><td>D.4</td><td>Iklim Keamanan</td><td>90.5</td></tr>
      </table>
    </body></html>
  `;
  const bytes = new TextEncoder().encode(html);
  const result = await parseRaporFileBuffer(toArrayBuffer(bytes), 'export_rapor.xlsx');

  assert.equal(result.schoolInfo.npsn, '20536850');
  assert.equal(result.schoolInfo.name, 'SDN SISIR 03');
  assert.equal(result.indicators.length, 5);
});

test('parseRaporFileBuffer detects HTML login/error web pages disguised as .xlsx', async () => {
  const htmlLogin = '<!DOCTYPE html><html><body><h1>Silakan Login SSO</h1></body></html>';
  const bytes = new TextEncoder().encode(htmlLogin);
  await assert.rejects(
    () => parseRaporFileBuffer(toArrayBuffer(bytes), 'rapor_redirect.xlsx'),
    /halaman web HTML/i
  );
});

test('parseRaporFileBuffer parses semicolon CSV even when named .xlsx', async () => {
  const csv = [
    'NPSN;20536880',
    'Nama Sekolah;SMP NEGERI 3 BATU',
    'A.1;Kemampuan Literasi;86,4',
    'A.2;Kemampuan Numerasi;75,2',
    'A.3;Karakter;88,1',
    'D.1;Kualitas Pembelajaran;80,5',
    'D.4;Iklim Keamanan;92,0',
  ].join('\n');
  const bytes = new TextEncoder().encode(csv);
  const result = await parseRaporFileBuffer(toArrayBuffer(bytes), 'Rapor_SMPN3.xlsx');

  assert.equal(result.schoolInfo.npsn, '20536880');
  assert.equal(result.indicators.length, 5);
  assert.equal(result.indicators.find((i) => i.code === 'A.1')?.score, 86.4);
});

test('parseRaporFileBuffer handles valid empty .xlsx without throwing unreadable-format error', async () => {
  const wb = new ExcelJS.Workbook();
  wb.addWorksheet('Sheet1');
  const buf = await wb.xlsx.writeBuffer();
  const result = await parseRaporFileBuffer(toArrayBuffer(new Uint8Array(buf)), 'Rapor_20536900.xlsx');

  assert.equal(result.schoolInfo.npsn, '20536900');
  assert.equal(result.indicators.length, 0);
});

test('parseRaporFileBuffer detects encrypted OLE2 .xlsx and gives clear password-removal error', async () => {
  const fakeOle = new Uint8Array(1024);
  fakeOle[0] = 0xd0;
  fakeOle[1] = 0xcf;
  fakeOle[2] = 0x11;
  fakeOle[3] = 0xe0;
  const marker = new TextEncoder().encode('EncryptedPackage');
  fakeOle.set(marker, 128);

  await assert.rejects(
    () => parseRaporFileBuffer(toArrayBuffer(fakeOle), 'rapor_terkunci.xlsx'),
    /terproteksi kata sandi/i
  );
});

test('parseRaporFileBuffer rejects empty 0-byte files clearly', async () => {
  await assert.rejects(
    () => parseRaporFileBuffer(new ArrayBuffer(0), 'kosong.xlsx'),
    /Berkas kosong/i
  );
});
