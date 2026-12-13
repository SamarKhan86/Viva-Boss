import type {
  FinishVivaRequest,
  FinishVivaResponse,
  SkipQuestionRequest,
  SkipQuestionResponse,
  StartVivaRequest,
  StartVivaResponse,
  SubmitAnswerRequest,
  SubmitAnswerResponse,
} from '@/types/viva';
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

async function postJson<TRequest, TResponse>(url: string, body: TRequest): Promise<TResponse> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new VivaApiError(
      'Unable to reach the Viva Boss server. Check your connection or switch to Simulated Mode.',
      { isNetworkError: true }
    );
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
  const result = await postJson<SubmitAnswerRequest, SubmitAnswerResponse>('/api/viva/answer', request);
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
  const result = await postJson<SkipQuestionRequest, SkipQuestionResponse>('/api/viva/skip', request);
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
export async function requestServerSpeechAudio(text: string, speed = 1): Promise<Blob> {
  const response = await fetch('/api/speech/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, speed }),
  });
  if (!response.ok) {
    throw new VivaApiError(`Speech synthesis service error (${response.status}).`, {
      status: response.status,
    });
  }
  return response.blob();
}
