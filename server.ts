import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { buildDeterministicRootCauseAnalysis } from './src/utils/aiRootCauseFallback';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '10mb' }));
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

    const promptText = `Lakukan analisis mendalam Peta Mutu Pendidikan berbasis Kurikulum Merdeka Pembelajaran Mendalam (Deep Learning) Update 2026 untuk:
Nama Satuan Pendidikan: ${schoolName || 'SD NEGERI GUNUNGSARI 04 BATU'}
NPSN: ${npsn || '20536900'}

Data Capaian 8 Standar Nasional Pendidikan (SNP):
${JSON.stringify(snpScores || [], null, 2)}

Indikator Prioritas Rapor Pendidikan:
${JSON.stringify(raporPendidikan || [], null, 2)}

Fokus / Pertanyaan Pengguna:
${userQuery || 'Lakukan diagnosis akar masalah dan rekomendasikan intervensi RKT berbasis Kurikulum Merdeka Deep Learning 2026 serta ARKAS 4.3.2 untuk meningkatkan skor terendah.'}

Mohon sertakan secara terstruktur:
1. DIAGNOSIS STRATEGIS & KORELASI ANTAR STANDAR (8 SNP).
2. PENERAPAN KURIKULUM MERDEKA DEEP LEARNING UPDATE 2026 (3 Prinsip: Berkesadaran/Mindful, Bermakna/Meaningful, Menggembirakan/Joyful; 3 Pengalaman Belajar: Memahami–Mengaplikasi–Merefleksi; serta 8 Dimensi Profil Lulusan).
3. IDENTIFIKASI AKAR MASALAH UTAMA (Spesifik per indikator Rapor Pendidikan).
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
              'Anda adalah Tenaga Ahli Penjaminan Mutu Pendidikan & Kurikulum Merdeka di Indonesia. Anda menguasai Rapor Pendidikan, 8 Standar Nasional Pendidikan (SNP), Perencanaan Berbasis Data (PBD: IRB), analisis SOAR & SWOT, pendekatan Pembelajaran Mendalam (Deep Learning Update 2026 Kemendikdasmen: Berkesadaran, Bermakna, Menggembirakan; Memahami–Mengaplikasi–Merefleksi; 8 Dimensi Profil Lulusan), RKT, serta penganggaran ARKAS 4.3.2 dan kegiatan Non-ARKAS (Rp 0). Berikan analisis mendalam dalam Bahasa Indonesia yang tajam dan dapat langsung diterapkan.',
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
