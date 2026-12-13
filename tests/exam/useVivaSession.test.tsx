import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useVivaSession } from '@/hooks/useVivaSession';
import { saveSessionSnapshot } from '@/lib/voice/sessionStorage';
import type { VivaConfig } from '@/types/exam';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}));

const testConfig: VivaConfig = {
  subject: 'Computer Networks',
  topic: 'TCP Congestion Control',
  mode: 'exam',
  difficulty: 'easy',
  totalQuestions: 2,
  timeLimitSeconds: 120,
  language: 'en-US',
  useMockApi: true,
};

describe('useVivaSession', () => {
  beforeEach(() => {
    pushMock.mockReset();
    window.sessionStorage.clear();
  });

  it('starts a simulated session, advances on submit, and redirects on completion', async () => {
    const { result } = renderHook(() => useVivaSession(testConfig));

    await act(async () => {
      await result.current.startExam(true);
    });

    expect(result.current.sessionId).toBeTruthy();
    expect(result.current.currentQuestion?.index).toBe(0);
    expect(result.current.isSimulatedMode).toBe(true);

    act(() => {
      result.current.setAnswerDraft('TCP uses slow start and AIMD for congestion control.');
    });

    await act(async () => {
      await result.current.submitAnswer();
    });

    expect(result.current.history).toHaveLength(1);
    expect(result.current.currentQuestion?.index).toBe(1);

    await act(async () => {
      await result.current.skipCurrentQuestion();
    });

    expect(result.current.examState).toBe('completed');
    expect(pushMock).toHaveBeenCalledWith(expect.stringContaining('/report/'));
  });

  it('recovers an active session from sessionStorage after refresh', () => {
    saveSessionSnapshot({
      sessionId: 'recovered-123',
      config: testConfig,
      examState: 'waiting',
      currentQuestion: {
        id: 'q-recovered',
        index: 1,
        text: 'Recovered question text',
        difficulty: 'medium',
      },
      history: [],
      remainingSeconds: 85,
      elapsedSeconds: 35,
      isSimulatedMode: true,
      savedAt: new Date().toISOString(),
    });

    const { result } = renderHook(() => useVivaSession(testConfig));

    expect(result.current.recoveredFromRefresh).toBe(true);
    expect(result.current.sessionId).toBe('recovered-123');
    expect(result.current.currentQuestion?.text).toBe('Recovered question text');
    expect(result.current.remainingSeconds).toBe(85);
  });
});
