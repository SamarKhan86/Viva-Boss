import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  finishVivaSession,
  sanitizeReportUrl,
  skipVivaQuestion,
  startVivaSession,
  submitVivaAnswer,
  VivaApiError,
} from '@/lib/voice/vivaApi';
import type { VivaConfig } from '@/types/viva';

const baseConfig: VivaConfig = {
  subject: 'Database Management Systems',
  topic: 'Normalization & ACID',
  mode: 'exam',
  difficulty: 'medium',
  totalQuestions: 3,
  timeLimitSeconds: 300,
  language: 'en-US',
  useMockApi: true,
};

describe('vivaApi & mock adapter', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('labels simulated responses and hides feedback in exam mode', async () => {
    const start = await startVivaSession({ config: baseConfig }, true);
    expect(start.isSimulated).toBe(true);
    expect(start.question.isSimulated).toBe(true);

    const ans = await submitVivaAnswer(
      {
        sessionId: start.sessionId,
        questionId: start.question.id,
        answerText: 'ACID ensures Atomicity, Consistency, Isolation, and Durability.',
        timeSpentSeconds: 18,
        mode: 'exam',
      },
      true
    );

    expect(ans.isSimulated).toBe(true);
    expect(ans.feedback).toBeNull();
    expect(ans.completed).toBe(false);
    expect(ans.nextQuestion?.index).toBe(1);
  });

  it('returns immediate feedback in practice mode and supports skipping', async () => {
    const start = await startVivaSession({ config: { ...baseConfig, mode: 'practice' } }, true);

    const ans = await submitVivaAnswer(
      {
        sessionId: start.sessionId,
        questionId: start.question.id,
        answerText: 'Normalization reduces redundancy and update anomalies across relational tables.',
        timeSpentSeconds: 12,
        mode: 'practice',
      },
      true
    );

    expect(ans.feedback).toBeTruthy();
    expect(ans.feedback?.isSimulated).toBe(true);
    expect(ans.feedback?.summary).toContain('[Simulated]');

    const skip = await skipVivaQuestion(
      {
        sessionId: start.sessionId,
        questionId: ans.nextQuestion!.id,
        mode: 'practice',
      },
      true
    );
    expect(skip.feedback?.score).toBe(0);

    const finish = await finishVivaSession(
      {
        sessionId: start.sessionId,
        reason: 'completed',
        totalTimeSpentSeconds: 45,
      },
      true
    );
    expect(finish.completed).toBe(true);
    expect(finish.reportUrl).toContain(start.sessionId);
  });

  it('throws VivaApiError with network flag when fetch fails in live mode', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(startVivaSession({ config: baseConfig }, false)).rejects.toMatchObject({
      name: 'VivaApiError',
      isNetworkError: true,
    });
  });

  it('strips feedback in exam mode even if a live backend returns it', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          completed: false,
          nextQuestion: { id: 'q2', index: 1, text: 'Next', difficulty: 'medium' },
          feedback: { summary: 'Should be hidden in exam mode' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const res = await submitVivaAnswer(
      {
        sessionId: 'live-1',
        questionId: 'q1',
        answerText: 'Some answer',
        timeSpentSeconds: 10,
        mode: 'exam',
      },
      false
    );

    expect(res.feedback).toBeNull();
  });

  it('sanitizes report redirect URLs to prevent open redirects', () => {
    expect(sanitizeReportUrl('/report/abc-123', 'abc-123')).toBe('/report/abc-123');
    expect(sanitizeReportUrl('https://evil.example/phish', 'abc-123')).toBe('/report/abc-123');
    expect(sanitizeReportUrl('javascript:alert(1)', 'abc-123')).toBe('/report/abc-123');
    expect(sanitizeReportUrl('//evil.example', 'abc-123')).toBe('/report/abc-123');
  });
});
