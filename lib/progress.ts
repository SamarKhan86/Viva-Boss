import type { SessionProgress, VivaSession } from "@/types/viva";

export function progress(session: VivaSession, reportId?: string): SessionProgress {
  return {
    sessionId: session.id,
    mode: session.mode,
    question: session.completedAt ? null : session.questions.at(-1) ?? null,
    answered: session.evaluations.length,
    questionCount: session.config.questionCount,
    feedback: session.evaluations.at(-1)?.feedback,
    reportId,
  };
}
