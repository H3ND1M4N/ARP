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

test('parseRaporFileBuffer extracts ALL main + sub-indicators across sheets with exact 2-decimal precision, numFmt %, and previous-year column before current-year', async () => {
  const wb = new ExcelJS.Workbook();

  // Sheet 1: Brief rounded overview (should NOT overwrite detailed Laporan Rapor scores)
  const summarySheet = wb.addWorksheet('1. Ringkasan');
  summarySheet.addRow(['NPSN', '20537123']);
  summarySheet.addRow(['Nama Satuan Pendidikan', 'SD NEGERI MERDEKA 01']);
  summarySheet.addRow(['Kabupaten/Kota', 'Kota Malang']);
  summarySheet.addRow(['Provinsi', 'Jawa Timur']);
  summarySheet.addRow(['Kode', 'Indikator', 'Skor']);
  summarySheet.addRow(['A.1', 'Kemampuan Literasi', 84.6]);

  // Sheet 2: Detailed Laporan Rapor where Skor 2024 precedes Skor 2025
  const reportSheet = wb.addWorksheet('2. Laporan Rapor');
  reportSheet.addRow([
    'No',
    'Nomor Indikator',
    'Nama Indikator',
    'Capaian',
    'Skor Rapor 2024',
    'Skor Rapor 2025',
    'Perubahan Skor dari Tahun Lalu',
    'Definisi Capaian',
    'Peringkat di Kab/Kota',
  ]);
  reportSheet.addRow([
    1,
    'A.1',
    'Kemampuan Literasi',
    'Baik',
    78.4,
    84.62,
    'Naik 6,22',
    'Sebagian besar peserta didik telah mencapai batas kompetensi minimum literasi membaca.',
    'Peringkat atas (1-20%)',
  ]);
  reportSheet.addRow([
    2,
    'A.1.1',
    'Kompetensi membaca teks informasi',
    'Baik',
    76.1,
    82.37,
    '+6.27',
    'Kemampuan peserta didik memahami teks informasi meningkat konsisten.',
    'Peringkat menengah atas',
  ]);

  // Sub-indicator using Excel native percentage numFmt (0.6123 formatted as 0.00%)
  const pctRow = reportSheet.addRow([
    3,
    'A.2',
    'Kemampuan Numerasi',
    'Sedang',
    63.38,
    0.6123,
    'Turun 2,15',
    'Peserta didik perlu penguatan pemecahan masalah matematika kontekstual.',
    'Peringkat menengah',
  ]);
  pctRow.getCell(6).numFmt = '0.00%';

  reportSheet.addRow([
    4,
    'A.2.1',
    'Kompetensi pada domain Bilangan',
    'Kurang',
    52.0,
    48.75,
    'Turun 3,25',
    'Perlu intervensi khusus pada pemahaman operasi bilangan.',
    'Peringkat bawah',
  ]);
  reportSheet.addRow([5, 'C.1', 'Proporsi PTK Bersertifikat', 'Baik', 70.0, 70.0, 'Tetap', 'Stabil dibanding tahun sebelumnya.', 'Baik']);
  reportSheet.addRow([6, 'D.1', 'Kualitas Pembelajaran', 'Baik', 72.1, 78.45, '+6.35', 'Pembelajaran interaktif berjalan baik.', 'Peringkat atas']);
  reportSheet.addRow([7, 'D.1.2', 'Dukungan Psikologis', 'Sedang', 64.5, 68.14, '+3.64', 'Guru memberi perhatian emosional kepada siswa.', 'Menengah']);
  reportSheet.addRow([8, 'E.2', 'Proporsi Pemanfaatan Sumber Daya untuk Peningkatan Mutu', 'Baik', 58.2, 74.88, '+16.68', 'Belanja BOSP berpihak pada mutu PTK.', 'Peringkat atas']);

  const buf = await wb.xlsx.writeBuffer();
  const result = await parseRaporFileBuffer(toArrayBuffer(new Uint8Array(buf)), 'Rapor_Lengkap_20537123.xlsx');

  assert.equal(result.schoolInfo.npsn, '20537123');
  assert.equal(result.schoolInfo.name, 'SD NEGERI MERDEKA 01');
  assert.equal(result.schoolInfo.city, 'Kota Malang');
  assert.equal(result.indicators.length, 8);

  // Verify natural sorting & exact decimal preservation without rounding
  assert.deepEqual(
    result.indicators.map((i) => i.code),
    ['A.1', 'A.1.1', 'A.2', 'A.2.1', 'C.1', 'D.1', 'D.1.2', 'E.2']
  );

  const a1 = result.indicators.find((i) => i.code === 'A.1')!;
  assert.equal(a1.score, 84.62); // Detailed sheet wins over summary 84.6
  assert.equal(a1.previousScore, 78.4);
  assert.equal(a1.delta, '+6.22');
  assert.equal(a1.sourceLabel, 'Baik');
  assert.equal(a1.sheetName, '2. Laporan Rapor');
  assert.equal(a1.extraDetails?.['Peringkat di Kab/Kota'], 'Peringkat atas (1-20%)');

  const a2 = result.indicators.find((i) => i.code === 'A.2')!;
  assert.equal(a2.score, 61.23); // 0.6123 numFmt 0.00% accurately extracted!
  assert.equal(a2.previousScore, 63.38);
  assert.equal(a2.delta, '-2.15');
  assert.equal(a2.label, 'Sedang');

  const a21 = result.indicators.find((i) => i.code === 'A.2.1')!;
  assert.equal(a21.score, 48.75);
  assert.equal(a21.isSubIndicator, true);
  assert.equal(a21.label, 'Kurang');

  const c1 = result.indicators.find((i) => i.code === 'C.1')!;
  assert.equal(c1.score, 70);
  assert.equal(c1.delta, '0');

  const d1 = result.indicators.find((i) => i.code === 'D.1')!;
  assert.equal(d1.score, 78.45);
});

