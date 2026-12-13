import { makeReport } from "@/lib/analytics/report";
import type { FinalReport, Verdict, VivaSession } from "@/types/viva";
import type { VivaConfig, VivaHistoryItem } from "@/types/exam";

// Simulated (mock API) exams never reach the analytics server, so their report is built
// in the browser with the same makeReport() and kept in sessionStorage.
export const SIM_PREFIX = "sim-session-";
export const simReportKey = (sessionId: string) => `viva_boss_report:${sessionId}`;

const difficulty = { easy: "foundation", medium: "intermediate", hard: "advanced" } as const;

export function buildSimReport(sessionId: string, config: VivaConfig, history: VivaHistoryItem[], elapsedSeconds: number): FinalReport {
  const completedAt = new Date().toISOString();
  const session: VivaSession = {
    id: sessionId,
    config: { topic: config.topic, difficulty: difficulty[config.difficulty], questionCount: history.length },
    mode: "simulation",
    startedAt: new Date(Date.now() - elapsedSeconds * 1000).toISOString(),
    completedAt,
    questions: history.map((h) => ({ id: h.questionId, topic: config.topic, prompt: h.questionText })),
    evaluations: history.map((h) => {
      // Mock feedback scores are out of 10.
      const pct = h.skipped ? 0 : Math.round(Math.min(10, Math.max(0, h.feedback?.score ?? 0)) * 10);
      const verdict: Verdict = pct >= 75 ? "correct" : pct > 0 ? "partial" : "incorrect";
      return {
        questionId: h.questionId,
        answer: h.skipped ? "(skipped)" : h.answerText,
        verdict,
        scores: { technicalAccuracy: pct, conceptualUnderstanding: pct, completeness: pct, clarity: pct },
        feedback: h.feedback?.summary ?? "",
        modelAnswer: "Model answers are available when the examiner runs with the AI engine.",
        revision: h.feedback?.improvements?.[0] ?? "",
      };
    }),
  };
  return makeReport(session, sessionId);
}

export function saveSimReport(report: FinalReport) {
  try {
    sessionStorage.setItem(simReportKey(report.id), JSON.stringify(report));
  } catch {
    // Storage full or blocked: the report page shows its empty state.
  }
}
