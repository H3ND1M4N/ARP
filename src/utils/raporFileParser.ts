import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import {
  ExtractedRaporIndicatorRow,
  ExtractedRaporSchoolInfo,
  parseRaporSheetRows,
} from './petaMutuMath';

export interface ParsedRaporFileResult {
  schoolInfo: ExtractedRaporSchoolInfo;
  indicators: ExtractedRaporIndicatorRow[];
  rawRowsCount: number;
  parserUsed: 'sheetjs' | 'exceljs' | 'jszip-xml' | 'text-table' | 'pdf';
}

const MAX_ROWS_PER_SHEET = 10000;
const MAX_COLS_PER_ROW = 128;

function getXlsxLib(): typeof XLSX {
  return (XLSX as unknown as { default?: typeof XLSX }).default || XLSX;
}

function getExcelJsLib(): typeof ExcelJS {
  return (ExcelJS as unknown as { default?: typeof ExcelJS }).default || ExcelJS;
}

function getJsZipLib(): typeof JSZip {
  return (JSZip as unknown as { default?: typeof JSZip }).default || JSZip;
}

function findZipHeaderOffset(bytes: Uint8Array): number {
  const limit = Math.min(bytes.length - 4, 512);
  for (let i = 0; i <= limit; i++) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      (bytes[i + 2] === 0x03 || bytes[i + 2] === 0x05) &&
      (bytes[i + 3] === 0x04 || bytes[i + 3] === 0x06)
    ) {
      return i;
    }
  }
  return -1;
}

function isOle2Magic(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0
  );
}

function isPdfMagic(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  );
}

function normalizeExcelJsCellValue(val: ExcelJS.CellValue): string | number {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string' || typeof val === 'number') return val;
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (val instanceof Date) return val.toISOString().split('T')[0];

  if (typeof val === 'object') {
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((part) => part.text || '').join('');
    }
    if ('result' in val) {
      const res = (val as { result?: unknown }).result;
      if (typeof res === 'string' || typeof res === 'number') return res;
      if (res instanceof Date) return res.toISOString().split('T')[0];
      return res !== null && res !== undefined ? String(res) : '';
    }
    if ('text' in val) {
      const inner = (val as { text?: unknown }).text;
      return typeof inner === 'string' || typeof inner === 'number'
        ? inner
        : normalizeExcelJsCellValue(inner as ExcelJS.CellValue);
    }
    if ('error' in val) return '';
  }

  return String(val);
}

function extractRowsWithSheetJs(bytes: Uint8Array): unknown[][] {
  const xlsx = getXlsxLib();
  const allRows: unknown[][] = [];

  const workbook = xlsx.read(bytes, {
    type: 'array',
    cellNF: false,
    cellStyles: false,
    cellHTML: false,
    cellFormula: false,
    WTF: false,
  });

  if (!workbook || !Array.isArray(workbook.SheetNames)) {
    return allRows;
  }

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets?.[sheetName];
    if (!sheet || !sheet['!ref']) continue;

    // Clamp overly wide sheets (e.g., styled up to XFD col 16384) to avoid browser OOM
    let safeRange: XLSX.Range | undefined;
    try {
      const decoded = xlsx.utils.decode_range(sheet['!ref']);
      safeRange = {
        s: { r: Math.max(0, decoded.s.r), c: Math.max(0, decoded.s.c) },
        e: {
          r: Math.min(decoded.e.r, MAX_ROWS_PER_SHEET - 1),
          c: Math.min(decoded.e.c, MAX_COLS_PER_ROW - 1),
        },
      };
    } catch {
      safeRange = undefined;
    }

    let rows: unknown[][] = [];
    try {
      rows = xlsx.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        raw: false,
        defval: '',
        range: safeRange,
      });
    } catch {
      try {
        rows = xlsx.utils.sheet_to_json<unknown[]>(sheet, {
          header: 1,
          raw: true,
          defval: '',
          range: safeRange,
        });
      } catch {
        rows = [];
      }
    }

    if (Array.isArray(rows) && rows.length > 0) {
      allRows.push(...rows);
    }
  }

  return allRows;
}

async function extractRowsWithExcelJs(bytes: Uint8Array): Promise<unknown[][]> {
  const Excel = getExcelJsLib();
  const workbook = new Excel.Workbook();
  const exactBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  await workbook.xlsx.load(exactBuffer as ArrayBuffer);

  const allRows: unknown[][] = [];
  workbook.eachSheet((worksheet) => {
    let rowCounter = 0;
    worksheet.eachRow({ includeEmpty: false }, (row) => {
      if (rowCounter >= MAX_ROWS_PER_SHEET) return;
      rowCounter += 1;

      const cells: unknown[] = [];
      let maxCol = 0;
      row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
        if (colNumber > MAX_COLS_PER_ROW) return;
        const val = normalizeExcelJsCellValue(cell.value);
        cells[colNumber - 1] = val;
        if (colNumber > maxCol) maxCol = colNumber;
      });

      if (maxCol > 0) {
        for (let i = 0; i < maxCol; i++) {
          if (cells[i] === undefined) cells[i] = '';
        }
        if (cells.some((c) => String(c).trim() !== '')) {
          allRows.push(cells);
        }
      }
    });
  });

  return allRows;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function columnLettersToIndex(letters: string): number {
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    const code = letters.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      idx = idx * 26 + (code - 64);
    }
  }
  return idx - 1;
}

function parseSharedStringsXml(xml: string): string[] {
  const strings: string[] = [];
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let siMatch: RegExpExecArray | null;
  while ((siMatch = siRegex.exec(xml)) !== null) {
    // Strip phonetic guide tags (<rPh>...</rPh>) before concatenating <t> text runs
    const cleaned = siMatch[1].replace(/<rPh\b[^>]*>[\s\S]*?<\/rPh>/g, '');
    const tRegex = /<t(?:\s+[^>]*)?>([\s\S]*?)<\/t>/g;
    let combined = '';
    let tMatch: RegExpExecArray | null;
    while ((tMatch = tRegex.exec(cleaned)) !== null) {
      combined += decodeXmlEntities(tMatch[1]);
    }
    strings.push(combined);
  }
  return strings;
}

function parseWorksheetXml(xml: string, sharedStrings: string[]): unknown[][] {
  const rows: unknown[][] = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRegex.exec(xml)) !== null) {
    if (rows.length >= MAX_ROWS_PER_SHEET) break;
    const rowBody = rowMatch[1];
    const rowCells: string[] = [];
    let nextSequentialCol = 0;
    let maxCol = -1;

    const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>|<c\b([^/>]*)\/>/g;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellRegex.exec(rowBody)) !== null) {
      const attrs = cellMatch[1] ?? cellMatch[3] ?? '';
      const inner = cellMatch[2] ?? '';

      const refMatch = attrs.match(/\br="([A-Za-z]+)\d+"/);
      const colIdx = refMatch
        ? columnLettersToIndex(refMatch[1].toUpperCase())
        : nextSequentialCol;
      nextSequentialCol = colIdx + 1;

      if (colIdx < 0 || colIdx >= MAX_COLS_PER_ROW) continue;

      const typeMatch = attrs.match(/\bt="([^"]+)"/);
      const cellType = typeMatch ? typeMatch[1] : '';

      let cellVal = '';
      if (cellType === 'inlineStr') {
        const tRegex = /<t(?:\s+[^>]*)?>([\s\S]*?)<\/t>/g;
        let tMatch: RegExpExecArray | null;
        while ((tMatch = tRegex.exec(inner)) !== null) {
          cellVal += decodeXmlEntities(tMatch[1]);
        }
      } else {
        const vMatch = inner.match(/<v(?:\s+[^>]*)?>([\s\S]*?)<\/v>/);
        if (vMatch) {
          const rawVal = decodeXmlEntities(vMatch[1]);
          if (cellType === 's') {
            const sstIdx = Number(rawVal);
            cellVal = Number.isInteger(sstIdx) && sharedStrings[sstIdx] !== undefined
              ? sharedStrings[sstIdx]
              : rawVal;
          } else {
            cellVal = rawVal;
          }
        }
      }

      if (cellVal.trim() !== '') {
        rowCells[colIdx] = cellVal.trim();
        if (colIdx > maxCol) maxCol = colIdx;
      }
    }

    if (maxCol >= 0) {
      for (let c = 0; c <= maxCol; c++) {
        if (rowCells[c] === undefined) rowCells[c] = '';
      }
      rows.push(rowCells);
    }
  }

  return rows;
}

/**
 * Direct JSZip + XML worksheet extractor.
 * Completely bypasses styles.xml, charts, drawings, comments, tables, and .rels validation,
 * recovering cell data from any OOXML .xlsx archive even when SheetJS and ExcelJS fail.
 */
async function extractRowsWithRawZipXml(bytes: Uint8Array): Promise<unknown[][]> {
  const Zip = getJsZipLib();
  const zip = await Zip.loadAsync(bytes);

  const fileNames = Object.keys(zip.files).filter((name) => !zip.files[name].dir);
  const sstPath = fileNames.find((name) => /(?:^|\/)xl\/sharedstrings\.xml$/i.test(name));
  const sharedStrings = sstPath
    ? parseSharedStringsXml(await zip.files[sstPath].async('string'))
    : [];

  const sheetPaths = fileNames
    .filter((name) => /(?:^|\/)xl\/worksheets\/[^/]+\.xml$/i.test(name))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const allRows: unknown[][] = [];
  for (const sheetPath of sheetPaths) {
    const xml = await zip.files[sheetPath].async('string');
    const parsedRows = parseWorksheetXml(xml, sharedStrings);
    if (parsedRows.length > 0) {
      allRows.push(...parsedRows);
    }
  }

  return allRows;
}

function decodeTextBuffer(bytes: Uint8Array): string {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes);
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

function stripXmlHtmlTags(input: string): string {
  return input
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractRowsFromTextOrHtml(bytes: Uint8Array): unknown[][] {
  const text = decodeTextBuffer(bytes).trim();
  if (!text) return [];

  if (/<tr[\s>]/i.test(text) || /<Row[\s>]/i.test(text)) {
    const rows: unknown[][] = [];
    const rowRegex = /<(?:tr|Row)\b[^>]*>([\s\S]*?)<\/(?:tr|Row)>/gi;
    let rowMatch: RegExpExecArray | null;
    while ((rowMatch = rowRegex.exec(text)) !== null) {
      const rowHtml = rowMatch[1];
      const cells: string[] = [];
      const cellRegex = /<(?:td|th|Cell)\b[^>]*>([\s\S]*?)<\/(?:td|th|Cell)>/gi;
      let cellMatch: RegExpExecArray | null;
      while ((cellMatch = cellRegex.exec(rowHtml)) !== null) {
        cells.push(stripXmlHtmlTags(cellMatch[1]));
      }
      if (cells.some((c) => c !== '')) {
        rows.push(cells);
      }
    }
    if (rows.length > 0) return rows;
  }

  // Reject raw HTML login/error pages without any table cells
  if (/^\s*(?:<!doctype\s+html|<html\b)/i.test(text) && !/<table[\s>]/i.test(text)) {
    throw new Error(
      'Berkas berisi halaman web HTML (bukan tabel Excel). Pastikan Anda mengunduh berkas Rapor Pendidikan secara langsung.'
    );
  }

  try {
    const xlsx = getXlsxLib();
    const wb = xlsx.read(text, { type: 'string', raw: false });
    const rows: unknown[][] = [];
    for (const name of wb.SheetNames) {
      const sheet = wb.Sheets?.[name];
      if (!sheet || !sheet['!ref']) continue;
      rows.push(...xlsx.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' }));
    }
    if (rows.length > 0) return rows;
  } catch {
    // Fall through to simple delimited parser
  }

  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length === 0) return [];
  const sample = lines.slice(0, 5).join('\n');
  const delimiter = sample.includes('\t') ? '\t' : sample.includes(';') ? ';' : ',';
  return lines.map((line) =>
    line.split(delimiter).map((cell) => cell.replace(/^"(.*)"$/, '$1').trim())
  );
}

function containsEncryptedMarker(bytes: Uint8Array): boolean {
  const sample = bytes.subarray(0, Math.min(bytes.length, 65536));
  const ascii = Array.from(sample)
    .filter((b) => b >= 32 && b <= 126)
    .map((b) => String.fromCharCode(b))
    .join('');
  return /EncryptedPackage|EncryptionInfo/i.test(ascii);
}

function pickBetterResult(
  current: ParsedRaporFileResult | null,
  candidate: ParsedRaporFileResult
): ParsedRaporFileResult {
  if (!current) return candidate;
  if (candidate.indicators.length > current.indicators.length) return candidate;
  if (
    candidate.indicators.length === current.indicators.length &&
    candidate.rawRowsCount > current.rawRowsCount
  ) {
    return candidate;
  }
  return current;
}

/**
 * Multi-engine resilient parser for uploaded Rapor Pendidikan files (.xlsx, .xls, .csv, .pdf).
 * Combines SheetJS, ExcelJS, direct JSZip OOXML XML extraction, and HTML/XML/CSV fallbacks.
 */
export async function parseRaporFileBuffer(
  arrayBuffer: ArrayBuffer,
  filename: string
): Promise<ParsedRaporFileResult> {
  const bytes = new Uint8Array(arrayBuffer);
  if (bytes.length === 0) {
    throw new Error('Berkas kosong (0 byte). Pastikan berkas Rapor Pendidikan Anda memiliki isi.');
  }

  const ext = filename.trim().split('.').pop()?.toLowerCase() || '';
  const zipOffset = findZipHeaderOffset(bytes);
  const zipBytes = zipOffset > 0 ? bytes.subarray(zipOffset) : bytes;
  const hasZipContainer = zipOffset >= 0;
  const isPdf = ext === 'pdf' || isPdfMagic(bytes);

  if (isPdf && !hasZipContainer && !isOle2Magic(bytes)) {
    const textSample = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 262144)));
    const lines = textSample
      .split(/[\r\n]+/)
      .map((l) => l.trim())
      .filter((l) => l.length > 2 && /[A-Za-z0-9]/.test(l))
      .map((l) => [l]);
    const extracted = parseRaporSheetRows(lines, filename);
    return {
      schoolInfo: extracted.schoolInfo,
      indicators: extracted.indicators,
      rawRowsCount: lines.length,
      parserUsed: 'pdf',
    };
  }

  if (isOle2Magic(bytes) && containsEncryptedMarker(bytes)) {
    throw new Error(
      'Berkas Excel terproteksi kata sandi (terenkripsi). Silakan buka berkas di Excel, hapus password/enkripsi (Save As .xlsx tanpa password), lalu unggah kembali.'
    );
  }

  const errors: string[] = [];
  let bestResult: ParsedRaporFileResult | null = null;

  // 1. ZIP-based OOXML spreadsheets (.xlsx / .xlsm)
  if (hasZipContainer) {
    // Engine A: SheetJS
    try {
      const sheetJsRows = extractRowsWithSheetJs(zipBytes);
      const extracted = parseRaporSheetRows(sheetJsRows, filename);
      bestResult = pickBetterResult(bestResult, {
        schoolInfo: extracted.schoolInfo,
        indicators: extracted.indicators,
        rawRowsCount: sheetJsRows.length,
        parserUsed: 'sheetjs',
      });
      if (bestResult.indicators.length >= 5) return bestResult;
    } catch (err) {
      errors.push(`SheetJS: ${err instanceof Error ? err.message : String(err)}`);
    }

    // Engine B: ExcelJS
    try {
      const excelJsRows = await extractRowsWithExcelJs(zipBytes);
      const extracted = parseRaporSheetRows(excelJsRows, filename);
      bestResult = pickBetterResult(bestResult, {
        schoolInfo: extracted.schoolInfo,
        indicators: extracted.indicators,
        rawRowsCount: excelJsRows.length,
        parserUsed: 'exceljs',
      });
      if (bestResult.indicators.length >= 5) return bestResult;
    } catch (err) {
      errors.push(`ExcelJS: ${err instanceof Error ? err.message : String(err)}`);
    }

    // Engine C: Direct JSZip + XML Worksheet reader (immune to styles/drawings/charts/Strict OOXML quirks)
    try {
      const zipXmlRows = await extractRowsWithRawZipXml(zipBytes);
      const extracted = parseRaporSheetRows(zipXmlRows, filename);
      bestResult = pickBetterResult(bestResult, {
        schoolInfo: extracted.schoolInfo,
        indicators: extracted.indicators,
        rawRowsCount: zipXmlRows.length,
        parserUsed: 'jszip-xml',
      });
      if (bestResult) return bestResult;
    } catch (err) {
      errors.push(`ZipXML: ${err instanceof Error ? err.message : String(err)}`);
    }

    if (bestResult) return bestResult;
  }

  // 2. Non-ZIP Excel (.xls BIFF8, .xlsb, .ods, XML Spreadsheet 2003, HTML-as-Excel, or CSV)
  try {
    const sheetJsRows = extractRowsWithSheetJs(bytes);
    if (sheetJsRows.length > 0) {
      const extracted = parseRaporSheetRows(sheetJsRows, filename);
      return {
        schoolInfo: extracted.schoolInfo,
        indicators: extracted.indicators,
        rawRowsCount: sheetJsRows.length,
        parserUsed: 'sheetjs',
      };
    }
  } catch (err) {
    errors.push(`SheetJS: ${err instanceof Error ? err.message : String(err)}`);
  }

  try {
    const textRows = extractRowsFromTextOrHtml(bytes);
    if (textRows.length > 0) {
      const extracted = parseRaporSheetRows(textRows, filename);
      return {
        schoolInfo: extracted.schoolInfo,
        indicators: extracted.indicators,
        rawRowsCount: textRows.length,
        parserUsed: 'text-table',
      };
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('halaman web HTML')) {
      throw err;
    }
    errors.push(`Text/HTML: ${err instanceof Error ? err.message : String(err)}`);
  }

  const detail = errors.length > 0 ? ` (${errors[0]})` : '';
  throw new Error(
    `Berkas tidak dapat dibaca${detail}. Pastikan format berupa .xlsx, .xls, .csv, atau .pdf yang valid dan tidak terproteksi kata sandi.`
  );
}
