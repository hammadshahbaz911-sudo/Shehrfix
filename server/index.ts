import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT ?? 3001);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim() ?? '';
const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN?.trim() || 'http://localhost:5173';

app.use(
  cors({
    origin: [CLIENT_ORIGIN, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    methods: ['GET', 'POST', 'OPTIONS'],
  }),
);
app.use(express.json({ limit: '8mb' }));

const requestSchema = z.object({
  imageDataUrl: z.string().min(10, 'Image data is required.'),
  description: z.string().max(600).optional().default(''),
});

const modelOutputSchema = z.object({
  suggestedCategory: z.enum([
    'garbage',
    'pothole',
    'blocked_footpath',
    'drainage_overflow',
  ]),
  suggestedTitle: z.string().min(4).max(90),
  description: z.string().min(8).max(400),
  visibleEvidence: z.array(z.string().min(2).max(120)).min(1).max(6),
  needsConfirmation: z.boolean().default(true),
});

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i.exec(dataUrl.trim());
  if (!match) return null;
  const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  return { mimeType: mime, base64: match[2] };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: GEMINI_API_KEY.length > 0,
    model: GEMINI_API_KEY.length > 0 ? GEMINI_MODEL : null,
  });
});

app.post('/api/analyze-issue', async (req, res) => {
  const parsedReq = requestSchema.safeParse(req.body);
  if (!parsedReq.success) {
    res.status(400).json({
      mode: 'error',
      message: parsedReq.error.issues[0]?.message ?? 'Invalid request payload.',
    });
    return;
  }

  const image = parseDataUrl(parsedReq.data.imageDataUrl);
  if (!image) {
    res.status(400).json({
      mode: 'error',
      message: 'Please provide a valid JPEG, PNG, or WebP image for AI analysis.',
    });
    return;
  }

  // Never fake a successful live AI response when API key is missing
  if (!GEMINI_API_KEY) {
    res.status(503).json({
      mode: 'unconfigured',
      message:
        'GEMINI_API_KEY is not configured on the server. Manual reporting mode is active — no fake AI response is returned.',
    });
    return;
  }

  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

  const promptText = [
    'You are a careful civic-issue triage assistant for ShehrFix in Karachi, Pakistan.',
    'Analyze the attached image and optional citizen description (may be in English or Roman Urdu).',
    'Classify into exactly one of these four categories:',
    '- garbage (garbage accumulation, overflowing bins, illegal dumping)',
    '- pothole (potholes, broken asphalt, damaged road surface)',
    '- blocked_footpath (debris, bricks, obstacles blocking pedestrian footpath)',
    '- drainage_overflow (clogged drain, sewage overflow, standing wastewater)',
    'Rules:',
    '1. Only describe facts directly visible in the image or stated by the user.',
    '2. Do NOT assign a priority score or estimate how many people are affected.',
    '3. Keep suggestedTitle concise (under 70 chars) and description neutral and factual (1-2 sentences).',
    '4. Always set needsConfirmation to true.',
    `Citizen description: ${parsedReq.data.description || '(none provided)'}`,
  ].join('\n');

  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  async function callGeminiOnce() {
    const generatePromise = ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          inlineData: {
            mimeType: image!.mimeType,
            data: image!.base64,
          },
        },
        { text: promptText },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            suggestedCategory: {
              type: 'STRING',
              enum: ['garbage', 'pothole', 'blocked_footpath', 'drainage_overflow'],
            },
            suggestedTitle: { type: 'STRING' },
            description: { type: 'STRING' },
            visibleEvidence: {
              type: 'ARRAY',
              items: { type: 'STRING' },
            },
            needsConfirmation: { type: 'BOOLEAN' },
          },
          required: [
            'suggestedCategory',
            'suggestedTitle',
            'description',
            'visibleEvidence',
            'needsConfirmation',
          ],
        },
      },
    });

    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timeoutId = setTimeout(() => {
        const err = new Error('Gemini request timed out.');
        err.name = 'AbortError';
        reject(err);
      }, 16000);
    });

    return Promise.race([generatePromise, timeoutPromise]);
  }

  try {
    let response;
    try {
      response = await callGeminiOnce();
    } catch (firstErr) {
      const status = (firstErr as { status?: number })?.status;
      if (status === 503 || status === 429) {
        if (timeoutId) clearTimeout(timeoutId);
        await new Promise((r) => setTimeout(r, 700));
        response = await callGeminiOnce();
      } else {
        throw firstErr;
      }
    }

    const rawText = response.text;
    if (!rawText) {
      throw new Error('Empty response from Gemini model.');
    }

    const json = JSON.parse(rawText);
    const validated = modelOutputSchema.safeParse(json);
    if (!validated.success) {
      throw new Error('Model response failed schema validation.');
    }

    res.json({
      mode: 'live',
      model: GEMINI_MODEL,
      suggestedCategory: validated.data.suggestedCategory,
      suggestedTitle: validated.data.suggestedTitle,
      description: validated.data.description,
      visibleEvidence: validated.data.visibleEvidence,
      needsConfirmation: true,
      disclaimer:
        'AI suggestion generated from visible image content. Please review and confirm before submitting.',
    });
  } catch (err) {
    console.error('[ShehrFix AI error]:', err);
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const apiStatus = (err as { status?: number })?.status;
    const isTransient = apiStatus === 503 || apiStatus === 429;
    res.status(isAbort ? 504 : isTransient ? 503 : 502).json({
      mode: 'error',
      message: isAbort
        ? 'Gemini request timed out. Please retry or select details manually.'
        : isTransient
          ? 'Gemini is temporarily busy due to high demand. Please retry in a moment or select details manually.'
          : 'Gemini analysis failed. Please verify your API key/model or proceed manually.',
    });
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
});

app.listen(PORT, () => {
  console.log(
    `[ShehrFix API] listening on http://localhost:${PORT} (Gemini configured: ${
      GEMINI_API_KEY.length > 0 ? 'YES' : 'NO - manual fallback active'
    })`,
  );
});
