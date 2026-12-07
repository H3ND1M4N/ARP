import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { buildDeterministicRootCauseAnalysis } from './src/utils/aiRootCauseFallback';
import {
  analyzeOldCurriculumText,
  buildUpdatedKurikulumFromUpload,
} from './src/utils/kurikulumUpdater';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '15mb' }));
app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(200).json({
      success: true,
      isDemoFallback: true,
      modelUsed: 'Analitik Mutu Terpadu (Mode Mandiri)',
      analysis: buildDeterministicRootCauseAnalysis({}),
    });
  }
  return next(err);
});

// Initialize GoogleGenAI SDK on server side with User-Agent telemetry
const apiKey = process.env.GEMINI_API_KEY || '';
const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// API Endpoint for AI Deep Thinking Quality Analysis
app.post('/api/ai/peta-mutu-analisis', async (req, res) => {
  const { schoolName, npsn, snpScores, raporPendidikan, userQuery } = req.body || {};

  try {
    if (!ai) {
      return res.json({
        success: true,
        isDemoFallback: true,
        modelUsed: 'Analitik Mutu Terpadu (Mode Mandiri)',
        analysis: buildDeterministicRootCauseAnalysis({
          schoolName,
          npsn,
          snpScores,
          raporPendidikan,
          userQuery,
        }),
      });
    }

    const promptText = `Lakukan analisis mendalam Peta Mutu Pendidikan (PBD, 8 SNP, SOAR, IRB, SWOT) untuk:
Nama Satuan Pendidikan: ${schoolName || 'SD NEGERI GUNUNGSARI 04 BATU'}
NPSN: ${npsn || '20536900'}

Data Capaian 8 Standar Nasional Pendidikan (SNP):
${JSON.stringify(snpScores || [], null, 2)}

Indikator Prioritas Rapor Pendidikan:
${JSON.stringify(raporPendidikan || [], null, 2)}

Fokus / Pertanyaan Pengguna:
${userQuery || 'Lakukan diagnosis akar masalah, berikan inspirasi bentuk kegiatan Kurikulum Merdeka Deep Learning (seperti budaya sekolah aman dan nyaman, belajar kontekstual, pembiasaan positif), dan rekomendasikan langkah RKT ARKAS 4.3.2 serta Non-ARKAS Rp 0.'}

Mohon sertakan secara terstruktur:
1. DIAGNOSIS STRATEGIS & KORELASI ANTAR STANDAR (8 SNP).
2. IDENTIFIKASI AKAR MASALAH UTAMA (Spesifik per indikator Rapor Pendidikan).
3. INSPIRASI BENTUK KEGIATAN (Pendekatan Kurikulum Merdeka Deep Learning: fokus hanya pada ragam ide bentuk kegiatan konkret yang berkesadaran, bermakna, dan menggembirakan seperti budaya sekolah aman dan nyaman, pojok baca ramah anak, belajar kontekstual, pembiasaan reflektif, dan Kombel guru).
4. PROGRAM BENAHI RKT 2027 (TW I-IV, berbayar ARKAS 4.3.2 & swadaya Non-ARKAS Rp 0).
5. PEMETAAN KODE REKENING ARKAS 4.3.2 KEMENDIKDASMEN & OPSI NON-ARKAS (Rp 0).
6. CATATAN TINDAK LANJUT & SUPERVISI.`;

    const callWithTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> => {
      return Promise.race([
        promise,
        new Promise<T>((_, reject) =>
          setTimeout(() => reject(new Error(`Timeout after ${ms}ms`)), ms)
        ),
      ]);
    };

    try {
      const result = await callWithTimeout(
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: promptText,
          config: {
            systemInstruction:
              'Anda adalah Tenaga Ahli Penjaminan Mutu Pendidikan di Indonesia. Anda menguasai Rapor Pendidikan, 8 Standar Nasional Pendidikan (SNP), Perencanaan Berbasis Data (PBD: IRB), analisis SOAR & SWOT, RKT, serta penganggaran ARKAS 4.3.2 dan kegiatan Non-ARKAS (Rp 0). Gunakan pendekatan Kurikulum Merdeka Deep Learning (Berkesadaran, Bermakna, Menggembirakan) secara khusus untuk memberikan inspirasi ragam bentuk kegiatan nyata di sekolah dan kelas (seperti budaya sekolah aman dan nyaman, lingkungan ramah anak, proyek belajar kontekstual, pembiasaan reflektif, dan komunitas belajar). Berikan analisis dalam Bahasa Indonesia yang praktis dan langsung dapat diterapkan.',
          },
        }),
        10000
      );
      const responseText = result.text?.trim();
      if (responseText) {
        return res.json({
          success: true,
          modelUsed: 'Gemini 4 Flash',
          analysis: responseText,
        });
      }
    } catch (geminiErr: any) {
      console.warn('Gemini attempt fell back to deterministic analyzer:', geminiErr?.message || geminiErr);
    }

    return res.json({
      success: true,
      isDemoFallback: true,
      modelUsed: 'Analitik Mutu Terpadu (Mode Mandiri)',
      analysis: buildDeterministicRootCauseAnalysis({
        schoolName,
        npsn,
        snpScores,
        raporPendidikan,
        userQuery,
      }),
    });
  } catch (error: any) {
    console.error('API Error in /api/ai/peta-mutu-analisis:', error);
    return res.json({
      success: true,
      isDemoFallback: true,
      modelUsed: 'Analitik Mutu Terpadu (Mode Mandiri)',
      analysis: buildDeterministicRootCauseAnalysis({
        schoolName,
        npsn,
        snpScores,
        raporPendidikan,
        userQuery,
      }),
    });
  }
});

// API Endpoint: Upload & Refine Old School Curriculum (KSP/KOSP) -> Updated KSP 2026 (Permendikdasmen 13/2025 + Deep Learning + Rapor Pendidikan)
app.post('/api/ai/kurikulum-update', async (req, res) => {
  const {
    school,
    standards,
    raporIndicators,
    filename,
    fileType,
    extractedText,
    pdfBase64,
  } = req.body || {};

  const safeSchool = school && typeof school.npsn === 'string' ? school : {
    npsn: '20536900',
    name: 'SD NEGERI GUNUNGSARI 04 BATU',
    level: 'SD',
    status: 'Negeri',
    accreditation: 'B',
    accreditationScore: 86.4,
    curriculum: 'Kurikulum Merdeka',
    address: '-',
    village: '-',
    district: 'Kec. Bumiaji',
    districtCode: '',
    city: 'Kota Batu',
    cityCode: '',
    province: 'Provinsi Jawa Timur',
    provinceCode: '',
    postalCode: '',
    principal: '-',
    principalNip: '-',
    supervisor: '-',
    supervisorNip: '-',
    studentsCount: 148,
    teachersCount: 11,
    classesCount: 6,
    roomsCount: 6,
    electricity: 'PLN',
    internet: 'Ada',
    lat: 0,
    lng: 0,
  };
  const safeStandards = Array.isArray(standards) ? standards : [];
  const safeIndicators = Array.isArray(raporIndicators) ? raporIndicators : [];

  const parsedOld = analyzeOldCurriculumText(
    typeof extractedText === 'string' ? extractedText : '',
    typeof filename === 'string' ? filename : 'Kurikulum_Lama.docx',
    fileType === 'docx' || fileType === 'pdf' || fileType === 'manual' ? fileType : 'txt'
  );

  const baseline = buildUpdatedKurikulumFromUpload(
    parsedOld,
    safeSchool,
    safeStandards,
    safeIndicators
  );

  if (!ai) {
    return res.json({
      success: true,
      isDemoFallback: true,
      result: baseline,
    });
  }

  try {
    const promptText = `Tugas Anda sebagai Pengawas Sekolah & Tim Pengembang Kurikulum Pusat Kurikulum Kemendikdasmen (Update 2026):
Edit dan sempurnakan dokumen KURIKULUM SEKOLAH LAMA milik satuan pendidikan berikut agar mutakhir dan sesuai dengan:
1. Permendikdasmen Nomor 13 Tahun 2025 (Perubahan atas Permendikbudristek No. 12 Tahun 2024).
2. Kepmendikdasmen Nomor 126/P/2025 tentang Pendekatan Pembelajaran Mendalam (Deep Learning: Berkesadaran/Mindful, Bermakna/Meaningful, Menggembirakan/Joyful; 4 Olahan Holistik: Olah Pikir, Olah Hati, Olah Rasa, Olah Raga; serta 8 Dimensi Profil Lulusan: Keimanan & Ketakwaan, Kewargaan, Penalaran Kritis, Kreativitas, Kolaborasi, Kemandirian, Kesehatan, Komunikasi).
3. Struktur Kokurikuler berbasis pengalaman nyata lintas disiplin yang fleksibel & efisien (menggantikan kekakuan pola P5 lama).
4. Kepmendikdasmen Nomor 127/P/2025 terkait opsi Mata Pelajaran Pilihan Koding dan Kecerdasan Artifisial (KKA) bertahap mulai kelas V-VI SD / VII SMP / X SMA.
5. Capaian Rapor Pendidikan & 8 SNP aktif sekolah ini.

Data Sekolah Aktif:
- Nama Sekolah: ${safeSchool.name} (NPSN: ${safeSchool.npsn}, Jenjang ${safeSchool.level})
- Kecamatan/Kota: ${safeSchool.district}, ${safeSchool.city}
- Rapor Pendidikan: ${JSON.stringify(safeIndicators.map((i: any) => ({ code: i.code, name: i.name, score: i.score, label: i.label })))}
- Rata-rata 8 SNP: ${JSON.stringify(safeStandards.map((s: any) => ({ code: s.code, name: s.name, score: s.score })))}

Ringkasan & Teks Dokumen Kurikulum Lama ("${parsedOld.filename}"):
Era Terdeteksi: ${parsedOld.detectedEra}
Visi Lama Terdeteksi: ${parsedOld.detectedVisi || '(tidak terdeteksi eksplisit)'}
Cuplikan Teks Kurikulum Lama:
${(parsedOld.fullText || '').slice(0, 8000)}

Sunting dan sempurnakan Visi, Misi (4-5 poin), Tujuan (3-4 poin), Perbandingan Sebelum vs Sesudah (4 aspek), dan Narasi Editorial Pengawas secara konkret dalam Bahasa Indonesia resmi KSP.`;

    const parts: any[] = [];
    if (typeof pdfBase64 === 'string' && pdfBase64.length > 20 && pdfBase64.length < 10_000_000) {
      parts.push({
        inlineData: {
          mimeType: 'application/pdf',
          data: pdfBase64,
        },
      });
    }
    parts.push({ text: promptText });

    const callWithTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
      Promise.race([
        promise,
        new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`Timeout after ${ms}ms`)), ms)),
      ]);

    const response = await callWithTimeout(
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction:
            'Anda adalah Pengawas Sekolah Senior dan Ahli Kurikulum Pusat Kurikulum Kemendikdasmen Update 2026. Pertahankan jati diri khas sekolah dari dokumen lama bila ada, lalu sempurnakan bahasanya menjadi KSP yang terhubung dengan Rapor Pendidikan, Pembelajaran Mendalam (Berkesadaran, Bermakna, Menggembirakan), 8 Dimensi Profil Lulusan, dan Permendikdasmen No. 13 Tahun 2025.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              refinedVision: { type: Type.STRING },
              refinedMissions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              refinedGoals: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              editorialNarrative: { type: Type.STRING },
              beforeAfterSummary: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    aspek: { type: Type.STRING },
                    kurikulumLama: { type: Type.STRING },
                    kurikulumUpdate2026: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      }),
      15000
    );

    const rawJson = response.text?.trim();
    if (rawJson) {
      const parsedAi = JSON.parse(rawJson);
      return res.json({
        success: true,
        result: {
          ...baseline,
          refinedVision:
            typeof parsedAi.refinedVision === 'string' && parsedAi.refinedVision.trim()
              ? parsedAi.refinedVision.trim()
              : baseline.refinedVision,
          refinedMissions:
            Array.isArray(parsedAi.refinedMissions) && parsedAi.refinedMissions.length > 0
              ? parsedAi.refinedMissions
              : baseline.refinedMissions,
          refinedGoals:
            Array.isArray(parsedAi.refinedGoals) && parsedAi.refinedGoals.length > 0
              ? parsedAi.refinedGoals
              : baseline.refinedGoals,
          editorialNarrative:
            typeof parsedAi.editorialNarrative === 'string' && parsedAi.editorialNarrative.trim()
              ? parsedAi.editorialNarrative.trim()
              : baseline.editorialNarrative,
          beforeAfterSummary:
            Array.isArray(parsedAi.beforeAfterSummary) && parsedAi.beforeAfterSummary.length > 0
              ? parsedAi.beforeAfterSummary
              : baseline.beforeAfterSummary,
          modelUsed: 'Gemini 4 Flash · Puskurjar 2026',
        },
      });
    }
  } catch (err: any) {
    console.warn('Gemini curriculum-update fallback:', err?.message || err);
  }

  return res.json({
    success: true,
    isDemoFallback: true,
    result: baseline,
  });
});

// Development vs Production middleware setup
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[SI-MANTAP Server] listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
