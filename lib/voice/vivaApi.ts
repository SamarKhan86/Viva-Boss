import type {
  FinishVivaRequest,
  FinishVivaResponse,
  SkipQuestionRequest,
  SkipQuestionResponse,
  StartVivaRequest,
  StartVivaResponse,
  SubmitAnswerRequest,
  SubmitAnswerResponse,
} from '@/types/exam';
import {
  mockFinishViva,
  mockSkipQuestion,
  mockStartViva,
  mockSubmitAnswer,
} from './mockVivaApi';

export class VivaApiError extends Error {
  readonly status?: number;
  readonly isNetworkError: boolean;

  constructor(message: string, options?: { status?: number; isNetworkError?: boolean }) {
    super(message);
    this.name = 'VivaApiError';
    this.status = options?.status;
    this.isNetworkError = Boolean(options?.isNetworkError);
  }
}

const REQUEST_TIMEOUT_MS = 15000;
// Grading and an on-demand follow-up can each take two five-second provider attempts.
const ANSWER_TIMEOUT_MS = 25_000;

export function sanitizeReportUrl(reportUrl: string | undefined, sessionId: string): string {
  const fallback = `/report/${encodeURIComponent(sessionId)}`;
  if (!reportUrl) {
    return fallback;
  }
  const trimmed = reportUrl.trim();
  if (trimmed.startsWith('/report/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  return fallback;
}

async function postJson<TRequest, TResponse>(url: string, body: TRequest, timeoutMs = REQUEST_TIMEOUT_MS): Promise<TResponse> {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    throw new VivaApiError(
      isAbort
        ? 'The Viva Boss server timed out. Retry or switch to Simulated Mode.'
        : 'Unable to reach the Viva Boss server. Check your connection or switch to Simulated Mode.',
      { isNetworkError: true }
    );
  } finally {
    globalThis.clearTimeout(timeoutId);
  }

  if (!response.ok) {
    let detail = `Server returned status ${response.status}.`;
    try {
      const payload = (await response.json()) as { error?: string; message?: string };
      if (payload.error || payload.message) {
        detail = payload.error ?? payload.message ?? detail;
      }
    } catch {
      // Ignore non-JSON error payloads
    }
    throw new VivaApiError(detail, { status: response.status });
  }

  return (await response.json()) as TResponse;
}

export async function startVivaSession(
  request: StartVivaRequest,
  useMockApi = false
): Promise<StartVivaResponse> {
  if (useMockApi) {
    return mockStartViva(request);
  }
  return postJson<StartVivaRequest, StartVivaResponse>('/api/viva/start', request);
}

export async function submitVivaAnswer(
  request: SubmitAnswerRequest,
  useMockApi = false
): Promise<SubmitAnswerResponse> {
  if (useMockApi) {
    return mockSubmitAnswer(request);
  }
  const result = await postJson<SubmitAnswerRequest, SubmitAnswerResponse>('/api/viva/answer', request, ANSWER_TIMEOUT_MS);
  // Enforce exam-mode rule client-side as defense-in-depth
  if (request.mode === 'exam') {
    return { ...result, feedback: null };
  }
  return result;
}

export async function skipVivaQuestion(
  request: SkipQuestionRequest,
  useMockApi = false
): Promise<SkipQuestionResponse> {
  if (useMockApi) {
    return mockSkipQuestion(request);
  }
  const result = await postJson<SkipQuestionRequest, SkipQuestionResponse>('/api/viva/skip', request, ANSWER_TIMEOUT_MS);
  if (request.mode === 'exam') {
    return { ...result, feedback: null };
  }
  return result;
}

export async function finishVivaSession(
  request: FinishVivaRequest,
  useMockApi = false
): Promise<FinishVivaResponse> {
  if (useMockApi) {
    return mockFinishViva(request);
  }
  return postJson<FinishVivaRequest, FinishVivaResponse>('/api/viva/finish', request);
}

/**
 * Optional server-side OpenAI TTS endpoint helper (only called when config.useServerSpeech is enabled).
 */
export async function requestServerSpeechAudio(
  text: string,
  speed = 1,
  signal?: AbortSignal
): Promise<Blob> {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), 25000);
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const response = await fetch('/api/speech/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, speed }),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new VivaApiError(`Speech synthesis service error (${response.status}).`, {
        status: response.status,
      });
    }
    return response.blob();
  } finally {
    globalThis.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}
