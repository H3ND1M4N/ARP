import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import {
  ExtractedRaporIndicatorRow,
  ExtractedRaporSchoolInfo,
  parseRaporSheetRows,
} from './petaMutuMath';

export interface ParsedRaporFileResult {
  schoolInfo: ExtractedRaporSchoolInfo;
  indicators: ExtractedRaporIndicatorRow[];
  rawRowsCount: number;
  parserUsed: 'sheetjs' | 'exceljs' | 'text-table' | 'pdf';
}

function isZipMagic(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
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
  const allRows: unknown[][] = [];

  // Prefer ignoring styles/HTML/formulas to minimize SSF/XML parser crashes on complex .xlsx files
  const workbook = XLSX.read(bytes, {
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

    let rows: unknown[][] = [];
    try {
      rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        raw: false,
        defval: '',
      });
    } catch {
      // Fallback to raw: true if SheetJS SSF number formatter throws on custom Indonesian/Excel formats
      try {
        rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
          header: 1,
          raw: true,
          defval: '',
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

async function extractRowsWithExcelJs(arrayBuffer: ArrayBuffer): Promise<unknown[][]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);

  const allRows: unknown[][] = [];
  workbook.eachSheet((worksheet) => {
    worksheet.eachRow({ includeEmpty: false }, (row) => {
      const cells: unknown[] = [];
      const colCount = Math.max(row.cellCount, row.actualCellCount, 0);
      for (let col = 1; col <= colCount; col++) {
        const cell = row.getCell(col);
        cells.push(normalizeExcelJsCellValue(cell.value));
      }
      if (cells.some((c) => String(c).trim() !== '')) {
        allRows.push(cells);
      }
    });
  });

  return allRows;
}

function decodeTextBuffer(bytes: Uint8Array): string {
  // Handle UTF-16 LE/BE BOM if exported from legacy Windows Excel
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

  // Case 1: HTML Table or Excel 2003 XML (<Row><Cell><Data>) exported with .xls/.xlsx extension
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

  // Case 2: Try SheetJS string mode (handles CSV, SYLK, XML SpreadsheetML, HTML)
  try {
    const wb = XLSX.read(text, { type: 'string', raw: false });
    const rows: unknown[][] = [];
    for (const name of wb.SheetNames) {
      const sheet = wb.Sheets?.[name];
      if (!sheet || !sheet['!ref']) continue;
      rows.push(...XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' }));
    }
    if (rows.length > 0) return rows;
  } catch {
    // Fall through to simple delimited parser
  }

  // Case 3: Plain CSV / semicolon / tab-delimited text fallback
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length === 0) return [];
  const sample = lines.slice(0, 5).join('\n');
  const delimiter = sample.includes('\t') ? '\t' : sample.includes(';') ? ';' : ',';
  return lines.map((line) =>
    line.split(delimiter).map((cell) => cell.replace(/^"(.*)"$/, '$1').trim())
  );
}

function containsEncryptedMarker(bytes: Uint8Array): boolean {
  // Check UTF-16LE "EncryptedPackage" or ASCII "EncryptedPackage" inside OLE2 container
  const sample = bytes.subarray(0, Math.min(bytes.length, 65536));
  const ascii = Array.from(sample)
    .filter((b) => b >= 32 && b <= 126)
    .map((b) => String.fromCharCode(b))
    .join('');
  return /EncryptedPackage|EncryptionInfo/i.test(ascii);
}

/**
 * Multi-engine resilient parser for uploaded Rapor Pendidikan files (.xlsx, .xls, .csv, .pdf).
 * Combines SheetJS, ExcelJS, and HTML/XML/CSV fallbacks so valid Excel files never fail due to single-parser quirks.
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
  const isPdf = ext === 'pdf' || isPdfMagic(bytes);

  if (isPdf && !isZipMagic(bytes) && !isOle2Magic(bytes)) {
    // Extract readable metadata/NPSN from PDF text stream where uncompressed; fallback cleanly to filename parsing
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

  const errors: string[] = [];

  // 1. If ZIP-based (.xlsx / .xlsm), try SheetJS and ExcelJS safely
  if (isZipMagic(bytes) || ext === 'xlsx' || ext === 'xlsm') {
    if (isZipMagic(bytes)) {
      let bestResult: ParsedRaporFileResult | null = null;

      try {
        const sheetJsRows = extractRowsWithSheetJs(bytes);
        const extracted = parseRaporSheetRows(sheetJsRows, filename);
        bestResult = {
          schoolInfo: extracted.schoolInfo,
          indicators: extracted.indicators,
          rawRowsCount: sheetJsRows.length,
          parserUsed: 'sheetjs',
        };
        if (extracted.indicators.length >= 5) {
          return bestResult;
        }
      } catch (err) {
        errors.push(`SheetJS: ${err instanceof Error ? err.message : String(err)}`);
      }

      try {
        const excelJsRows = await extractRowsWithExcelJs(arrayBuffer);
        const extracted = parseRaporSheetRows(excelJsRows, filename);
        const excelJsResult: ParsedRaporFileResult = {
          schoolInfo: extracted.schoolInfo,
          indicators: extracted.indicators,
          rawRowsCount: excelJsRows.length,
          parserUsed: 'exceljs',
        };
        if (
          !bestResult ||
          excelJsResult.indicators.length > bestResult.indicators.length ||
          (excelJsResult.indicators.length === bestResult.indicators.length &&
            excelJsResult.rawRowsCount > bestResult.rawRowsCount)
        ) {
          return excelJsResult;
        }
        return bestResult;
      } catch (err) {
        errors.push(`ExcelJS: ${err instanceof Error ? err.message : String(err)}`);
        if (bestResult) return bestResult;
      }
    } else {
      // File has .xlsx extension but is NOT a ZIP container (e.g., OLE2 encrypted, BIFF8 .xls, HTML table, XML, or CSV saved as .xlsx)
      if (isOle2Magic(bytes) && containsEncryptedMarker(bytes)) {
        throw new Error(
          'Berkas Excel terproteksi kata sandi (terenkripsi). Silakan buka berkas di Excel, hapus password/proteksi (Save As .xlsx tanpa enkripsi), lalu unggah kembali.'
        );
      }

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
        errors.push(`SheetJS non-ZIP: ${err instanceof Error ? err.message : String(err)}`);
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
        errors.push(`Text fallback: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  // 2. For .xls, .csv, or other spreadsheet types
  if (isOle2Magic(bytes) && containsEncryptedMarker(bytes)) {
    throw new Error(
      'Berkas Excel terproteksi kata sandi (terenkripsi). Silakan hapus password file di Excel lalu unggah kembali.'
    );
  }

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
    errors.push(`Text/HTML: ${err instanceof Error ? err.message : String(err)}`);
  }

  const detail = errors.length > 0 ? ` (${errors[0]})` : '';
  throw new Error(
    `Berkas tidak dapat dibaca${detail}. Pastikan format berupa .xlsx, .xls, .csv, atau .pdf yang valid dan tidak terproteksi kata sandi.`
  );
}
