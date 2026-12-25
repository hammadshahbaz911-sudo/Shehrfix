import type { AiAnalysisResponse } from '../types/issue';
import { aiAnalysisResponseSchema } from './validation';

const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').replace(
  /\/$/,
  '',
);

export interface BackendHealth {
  ok: boolean;
  geminiConfigured: boolean;
  model: string | null;
}

export type AiAnalysisResult =
  | { status: 'ok'; data: AiAnalysisResponse }
  | { status: 'unconfigured'; message: string }
  | { status: 'error'; message: string; retryable: boolean };

export async function checkBackendHealth(signal?: AbortSignal): Promise<BackendHealth> {
  try {
    const res = await fetch(`${API_BASE}/api/health`, { signal });
    if (!res.ok) {
      return { ok: false, geminiConfigured: false, model: null };
    }
    const json = (await res.json()) as Partial<BackendHealth>;
    return {
      ok: Boolean(json.ok),
      geminiConfigured: Boolean(json.geminiConfigured),
      model: typeof json.model === 'string' ? json.model : null,
    };
  } catch {
    return { ok: false, geminiConfigured: false, model: null };
  }
}

export async function analyzeIssueWithAi(params: {
  imageDataUrl: string;
  userDescription: string;
  timeoutMs?: number;
}): Promise<AiAnalysisResult> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), params.timeoutMs ?? 18000);

  try {
    const res = await fetch(`${API_BASE}/api/analyze-issue`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageDataUrl: params.imageDataUrl,
        description: params.userDescription,
      }),
      signal: controller.signal,
    });

    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;

    if (res.status === 503 && payload?.mode === 'unconfigured') {
      return {
        status: 'unconfigured',
        message:
          typeof payload.message === 'string'
            ? payload.message
            : 'Gemini API key is not configured on the server. Using manual reporting mode.',
      };
    }

    if (!res.ok) {
      return {
        status: 'error',
        message:
          typeof payload?.message === 'string'
            ? payload.message
            : 'AI analysis could not be completed. You can retry or select details manually.',
        retryable: res.status >= 500 || res.status === 429,
      };
    }

    const parsed = aiAnalysisResponseSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        status: 'error',
        message:
          'Received an unexpected response format from AI triage. Please select category manually.',
        retryable: true,
      };
    }

    return { status: 'ok', data: parsed.data };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        status: 'error',
        message: 'AI analysis timed out. Please retry or continue with manual entry.',
        retryable: true,
      };
    }
    return {
      status: 'error',
      message:
        'Could not reach the ShehrFix AI backend. Manual reporting works completely offline.',
      retryable: true,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
