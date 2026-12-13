import { describe, expect, it } from 'vitest';
import { buildSimReport } from '@/lib/voice/simReport';
import type { VivaConfig, VivaHistoryItem } from '@/types/exam';

const config: VivaConfig = {
  subject: 'OS', topic: 'Deadlocks', mode: 'exam', difficulty: 'medium',
  totalQuestions: 2, timeLimitSeconds: 600, language: 'en-US',
};
const item = (id: string, score: number | undefined, skipped = false): VivaHistoryItem => ({
  questionId: id, questionIndex: 0, questionText: `Q ${id}`, difficulty: 'medium',
  answerText: skipped ? '' : 'answer', skipped, timestamp: new Date().toISOString(),
  feedback: score === undefined ? undefined : { score, summary: 'ok' },
});

describe('buildSimReport', () => {
  it('scores out of 100 and counts verdicts from mock feedback', () => {
    const report = buildSimReport('sim-session-x', config, [item('a', 8), item('b', 0, true)], 120);
    expect(report.id).toBe('sim-session-x');
    expect(report.attempted).toBe(2);
    expect(report.verdicts).toEqual({ correct: 1, partial: 0, incorrect: 1 });
    expect(report.overallScore).toBe(40);
    expect(report.mode).toBe('simulation');
  });
});
