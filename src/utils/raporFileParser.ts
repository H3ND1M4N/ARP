import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import {
  ExtractedRaporIndicatorRow,
  ExtractedRaporSchoolInfo,
  ParsedSheetInput,
  parseRaporSheetRows,
  parseRaporWorkbookSheets,
} from './petaMutuMath';

export interface ParsedRaporFileResult {
  schoolInfo: ExtractedRaporSchoolInfo;
  indicators: ExtractedRaporIndicatorRow[];
  rawRowsCount: number;
  sheetNames?: string[];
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

function formatPercentageScaled(num: number, numFmt?: string): string | number {
  if (numFmt && /%/.test(numFmt) && !/\[.*%.*\]/.test(numFmt) && Math.abs(num) <= 1.0001) {
    const pct = Math.round(num * 100 * 10000) / 10000;
    return `${pct}%`;
  }
  return num;
}

function normalizeExcelJsCellValue(val: ExcelJS.CellValue, numFmt?: string): string | number {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') return formatPercentageScaled(val, numFmt);
  if (typeof val === 'string') return val;
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (val instanceof Date) return val.toISOString().split('T')[0];

  if (typeof val === 'object') {
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((part) => part.text || '').join('');
    }
    if ('result' in val) {
      const res = (val as { result?: unknown }).result;
      if (typeof res === 'number') return formatPercentageScaled(res, numFmt);
      if (typeof res === 'string') return res;
      if (res instanceof Date) return res.toISOString().split('T')[0];
      return res !== null && res !== undefined ? String(res) : '';
    }
    if ('text' in val) {
      const inner = (val as { text?: unknown }).text;
      if (typeof inner === 'number') return formatPercentageScaled(inner, numFmt);
      return typeof inner === 'string'
        ? inner
        : normalizeExcelJsCellValue(inner as ExcelJS.CellValue, numFmt);
    }
    if ('error' in val) return '';
  }

  return String(val);
}

function extractSheetsWithSheetJs(bytes: Uint8Array): ParsedSheetInput[] {
  const xlsx = getXlsxLib();
  const sheets: ParsedSheetInput[] = [];

  const workbook = xlsx.read(bytes, {
    type: 'array',
    cellNF: false,
    cellStyles: false,
    cellHTML: false,
    cellFormula: false,
    WTF: false,
  });

  if (!workbook || !Array.isArray(workbook.SheetNames)) {
    return sheets;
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
      sheets.push({ sheetName, rows });
    }
  }

  return sheets;
}

async function extractSheetsWithExcelJs(bytes: Uint8Array): Promise<ParsedSheetInput[]> {
  const Excel = getExcelJsLib();
  const workbook = new Excel.Workbook();
  const exactBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  await workbook.xlsx.load(exactBuffer as ArrayBuffer);

  const sheets: ParsedSheetInput[] = [];
  workbook.eachSheet((worksheet) => {
    const sheetRows: unknown[][] = [];
    let rowCounter = 0;
    worksheet.eachRow({ includeEmpty: false }, (row) => {
      if (rowCounter >= MAX_ROWS_PER_SHEET) return;
      rowCounter += 1;

      const cells: unknown[] = [];
      let maxCol = 0;
      row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
        if (colNumber > MAX_COLS_PER_ROW) return;
        const val = normalizeExcelJsCellValue(cell.value, cell.numFmt);
        cells[colNumber - 1] = val;
        if (colNumber > maxCol) maxCol = colNumber;
      });

      if (maxCol > 0) {
        for (let i = 0; i < maxCol; i++) {
          if (cells[i] === undefined) cells[i] = '';
        }
        if (cells.some((c) => String(c).trim() !== '')) {
          sheetRows.push(cells);
        }
      }
    });

    if (sheetRows.length > 0) {
      sheets.push({ sheetName: worksheet.name || `Sheet ${sheets.length + 1}`, rows: sheetRows });
    }
  });

  return sheets;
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

function parseWorkbookSheetNamesXml(xml: string): string[] {
  const names: string[] = [];
  const sheetRegex = /<sheet\b[^>]*\bname="([^"]+)"[^>]*>/g;
  let match: RegExpExecArray | null;
  while ((match = sheetRegex.exec(xml)) !== null) {
    names.push(decodeXmlEntities(match[1]));
  }
  return names;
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
async function extractSheetsWithRawZipXml(bytes: Uint8Array): Promise<ParsedSheetInput[]> {
  const Zip = getJsZipLib();
  const zip = await Zip.loadAsync(bytes);

  const fileNames = Object.keys(zip.files).filter((name) => !zip.files[name].dir);
  const sstPath = fileNames.find((name) => /(?:^|\/)xl\/sharedstrings\.xml$/i.test(name));
  const sharedStrings = sstPath
    ? parseSharedStringsXml(await zip.files[sstPath].async('string'))
    : [];

  const wbPath = fileNames.find((name) => /(?:^|\/)xl\/workbook\.xml$/i.test(name));
  const wbSheetNames = wbPath
    ? parseWorkbookSheetNamesXml(await zip.files[wbPath].async('string'))
    : [];

  const sheetPaths = fileNames
    .filter((name) => /(?:^|\/)xl\/worksheets\/[^/]+\.xml$/i.test(name))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const sheets: ParsedSheetInput[] = [];
  for (let idx = 0; idx < sheetPaths.length; idx++) {
    const xml = await zip.files[sheetPaths[idx]].async('string');
    const parsedRows = parseWorksheetXml(xml, sharedStrings);
    if (parsedRows.length > 0) {
      sheets.push({
        sheetName: wbSheetNames[idx] || `Sheet ${idx + 1}`,
        rows: parsedRows,
      });
    }
  }

  return sheets;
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

function extractSheetsFromTextOrHtml(bytes: Uint8Array): ParsedSheetInput[] {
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
    if (rows.length > 0) return [{ sheetName: 'HTML/XML Table', rows }];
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
    const sheets: ParsedSheetInput[] = [];
    for (const name of wb.SheetNames) {
      const sheet = wb.Sheets?.[name];
      if (!sheet || !sheet['!ref']) continue;
      const rows = xlsx.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' });
      if (rows.length > 0) sheets.push({ sheetName: name, rows });
    }
    if (sheets.length > 0) return sheets;
  } catch {
    // Fall through to simple delimited parser
  }

  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length === 0) return [];
  const sample = lines.slice(0, 5).join('\n');
  const delimiter = sample.includes('\t') ? '\t' : sample.includes(';') ? ';' : ',';
  const rows = lines.map((line) =>
    line.split(delimiter).map((cell) => cell.replace(/^"(.*)"$/, '$1').trim())
  );
  return [{ sheetName: 'CSV', rows }];
}

function containsEncryptedMarker(bytes: Uint8Array): boolean {
  const sample = bytes.subarray(0, Math.min(bytes.length, 65536));
  const ascii = Array.from(sample)
    .filter((b) => b >= 32 && b <= 126)
    .map((b) => String.fromCharCode(b))
    .join('');
  return /EncryptedPackage|EncryptionInfo/i.test(ascii);
}

function countRichMetadata(indicators: ExtractedRaporIndicatorRow[]): number {
  return indicators.reduce((acc, item) => {
    let pts = 0;
    if (item.previousScore !== null && item.previousScore !== undefined) pts += 1;
    if (item.delta) pts += 1;
    if (item.definition) pts += 1;
    if (item.sourceLabel) pts += 1;
    if (item.extraDetails && Object.keys(item.extraDetails).length > 0) pts += 1;
    return acc + pts;
  }, 0);
}

function countRowsAcrossSheets(sheets: ParsedSheetInput[]): number {
  return sheets.reduce((sum, s) => sum + s.rows.length, 0);
}

function pickBetterResult(
  current: ParsedRaporFileResult | null,
  candidate: ParsedRaporFileResult
): ParsedRaporFileResult {
  if (!current) return candidate;
  if (candidate.indicators.length > current.indicators.length) return candidate;
  if (candidate.indicators.length === current.indicators.length) {
    const candidateRichness = countRichMetadata(candidate.indicators);
    const currentRichness = countRichMetadata(current.indicators);
    if (candidateRichness > currentRichness) return candidate;
    if (candidateRichness === currentRichness && candidate.rawRowsCount > current.rawRowsCount) {
      return candidate;
    }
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
    const textSample = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 524288)));
    const pdfParenStrings = Array.from(textSample.matchAll(/\(([^()]{2,200})\)\s*(?:Tj|')/g)).map((m) =>
      m[1].replace(/\\([()\\])/g, '$1').trim()
    );
    const rawLines = textSample
      .split(/[\r\n]+/)
      .map((l) => l.trim())
      .filter((l) => l.length > 2 && /[A-Za-z0-9]/.test(l));
    const combinedLines = [...rawLines, ...pdfParenStrings].map((l) => [l]);
    const extracted = parseRaporSheetRows(combinedLines, filename);
    return {
      schoolInfo: extracted.schoolInfo,
      indicators: extracted.indicators,
      rawRowsCount: combinedLines.length,
      sheetNames: ['Dokumen PDF'],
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
      const sheetJsSheets = extractSheetsWithSheetJs(zipBytes);
      const extracted = parseRaporWorkbookSheets(sheetJsSheets, filename);
      bestResult = pickBetterResult(bestResult, {
        schoolInfo: extracted.schoolInfo,
        indicators: extracted.indicators,
        rawRowsCount: countRowsAcrossSheets(sheetJsSheets),
        sheetNames: sheetJsSheets.map((s) => s.sheetName),
        parserUsed: 'sheetjs',
      });
    } catch (err) {
      errors.push(`SheetJS: ${err instanceof Error ? err.message : String(err)}`);
    }

    // Engine B: ExcelJS (check as well so multi-sheet formula results or percentage numFmt aren't lost)
    try {
      const excelJsSheets = await extractSheetsWithExcelJs(zipBytes);
      const extracted = parseRaporWorkbookSheets(excelJsSheets, filename);
      bestResult = pickBetterResult(bestResult, {
        schoolInfo: extracted.schoolInfo,
        indicators: extracted.indicators,
        rawRowsCount: countRowsAcrossSheets(excelJsSheets),
        sheetNames: excelJsSheets.map((s) => s.sheetName),
        parserUsed: 'exceljs',
      });
    } catch (err) {
      errors.push(`ExcelJS: ${err instanceof Error ? err.message : String(err)}`);
    }

    // Engine C: Direct JSZip + XML Worksheet reader (runs if engines failed or extracted 0 indicators)
    if (!bestResult || bestResult.indicators.length === 0) {
      try {
        const zipXmlSheets = await extractSheetsWithRawZipXml(zipBytes);
        const extracted = parseRaporWorkbookSheets(zipXmlSheets, filename);
        bestResult = pickBetterResult(bestResult, {
          schoolInfo: extracted.schoolInfo,
          indicators: extracted.indicators,
          rawRowsCount: countRowsAcrossSheets(zipXmlSheets),
          sheetNames: zipXmlSheets.map((s) => s.sheetName),
          parserUsed: 'jszip-xml',
        });
      } catch (err) {
        errors.push(`ZipXML: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    if (bestResult) return bestResult;
  }

  // 2. Non-ZIP Excel (.xls BIFF8, .xlsb, .ods, XML Spreadsheet 2003, HTML-as-Excel, or CSV)
  try {
    const sheetJsSheets = extractSheetsWithSheetJs(bytes);
    if (sheetJsSheets.length > 0) {
      const extracted = parseRaporWorkbookSheets(sheetJsSheets, filename);
      return {
        schoolInfo: extracted.schoolInfo,
        indicators: extracted.indicators,
        rawRowsCount: countRowsAcrossSheets(sheetJsSheets),
        sheetNames: sheetJsSheets.map((s) => s.sheetName),
        parserUsed: 'sheetjs',
      };
    }
  } catch (err) {
    errors.push(`SheetJS: ${err instanceof Error ? err.message : String(err)}`);
  }

  try {
    const textSheets = extractSheetsFromTextOrHtml(bytes);
    if (textSheets.length > 0) {
      const extracted = parseRaporWorkbookSheets(textSheets, filename);
      return {
        schoolInfo: extracted.schoolInfo,
        indicators: extracted.indicators,
        rawRowsCount: countRowsAcrossSheets(textSheets),
        sheetNames: textSheets.map((s) => s.sheetName),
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
