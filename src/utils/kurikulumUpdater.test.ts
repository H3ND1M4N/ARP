import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  DEFAULT_SCHOOL,
  DEFAULT_SNP_STANDARDS,
  DEFAULT_RAPOR_INDICATORS,
} from '../data/simantapData';
import {
  analyzeOldCurriculumText,
  parseUploadedCurriculumBuffer,
  buildUpdatedKurikulumFromUpload,
  createUpdatedKspDocxBuffer,
  extractTextFromDocxBuffer,
} from './kurikulumUpdater';

async function createMinimalDocxBuffer(paragraphs: string[]): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'
  );
  zip.file(
    '_rels/.rels',
    '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'
  );
  const body = paragraphs
    .map((text) => `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`)
    .join('');
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`
  );
  return zip.generateAsync({ type: 'uint8array' });
}

test('parseUploadedCurriculumBuffer extracts text, Visi, Misi, and legacy P5/KOSP markers from .docx', async () => {
  const docxBytes = await createMinimalDocxBuffer([
    'KURIKULUM OPERASIONAL SATUAN PENDIDIKAN (KOSP) 2023/2024',
    'SD NEGERI GUNUNGSARI 04 BATU NPSN 20536900',
    'Acuan: Permendikbudristek No. 12 Tahun 2024 dan P5 Profil Pelajar Pancasila',
    'Visi:',
    'Terwujudnya siswa cerdas dan berkarakter mulia',
    'Misi:',
    '1. Melaksanakan pembelajaran aktif.',
    '2. Melaksanakan projek P5 kewirausahaan.',
  ]);

  const parsed = await parseUploadedCurriculumBuffer(docxBytes, 'KOSP_Lama_2023.docx');
  assert.equal(parsed.fileType, 'docx');
  assert.equal(parsed.detectedNpsn, '20536900');
  assert.ok(parsed.detectedVisi?.includes('Terwujudnya siswa cerdas'));
  assert.equal(parsed.detectedMisi.length, 2);
  assert.equal(parsed.hasDeepLearningPrincipals, false);
  assert.equal(parsed.hasEightGraduateDimensions, false);
  assert.ok(parsed.legacyIndicators.length >= 1);
});

test('buildUpdatedKurikulumFromUpload upgrades old KSP with Permendikdasmen 13/2025, 8 Dimensi, Deep Learning, and Rapor', () => {
  const oldParsed = analyzeOldCurriculumText(
    'KOSP 2023 P5 Profil Pelajar Pancasila\nVisi:\nMembentuk siswa beriman dan disiplin',
    'KOSP_2023.txt',
    'txt'
  );

  const updated = buildUpdatedKurikulumFromUpload(
    oldParsed,
    DEFAULT_SCHOOL,
    DEFAULT_SNP_STANDARDS,
    DEFAULT_RAPOR_INDICATORS
  );

  assert.equal(updated.auditItems.length, 5);
  assert.equal(updated.eightGraduateDimensions.length, 8);
  assert.equal(updated.fourHolisticPillars.length, 4);
  assert.ok(updated.regulatoryBasis.some((r) => r.includes('Permendikdasmen Nomor 13 Tahun 2025')));
  assert.ok(updated.regulatoryBasis.some((r) => r.includes('126/P/2025')));
  assert.ok(updated.regulatoryBasis.some((r) => r.includes('127/P/2025')));
  assert.ok(updated.refinedVision.includes('Membentuk siswa beriman dan disiplin'));
  assert.ok(updated.refinedVision.includes('berkesadaran, bermakna, menggembirakan'));
  assert.ok(updated.deepLearningStructures.some((s) => s.title.includes('Koding')));
});

test('createUpdatedKspDocxBuffer builds valid round-trip Word .docx readable by extractTextFromDocxBuffer', async () => {
  const oldParsed = analyzeOldCurriculumText('KOSP Lama 2023 P5', 'KOSP.txt', 'txt');
  const updated = buildUpdatedKurikulumFromUpload(
    oldParsed,
    DEFAULT_SCHOOL,
    DEFAULT_SNP_STANDARDS,
    DEFAULT_RAPOR_INDICATORS
  );

  const docxBuffer = await createUpdatedKspDocxBuffer(
    DEFAULT_SCHOOL,
    updated.refinedVision,
    updated.refinedMissions.join('\n'),
    updated.refinedGoals.join('\n'),
    updated,
    '2026/2027'
  );

  const roundTripText = await extractTextFromDocxBuffer(docxBuffer);
  assert.ok(roundTripText.includes('KURIKULUM SATUAN PENDIDIKAN (KSP) HASIL PEMUTAKHIRAN 2026/2027'));
  assert.ok(roundTripText.includes(DEFAULT_SCHOOL.name));
  assert.ok(roundTripText.includes('Permendikdasmen No. 13 Tahun 2025'));
  assert.ok(roundTripText.includes('8 Dimensi Profil Lulusan'));
});
