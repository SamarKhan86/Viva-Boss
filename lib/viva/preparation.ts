import { after } from "next/server";
import { prepareQuestions } from "@/lib/ai/adapter";
import { normalizePrompt } from "@/lib/ai/examiner";
import { readWorkspace, saveWorkspace } from "@/lib/storage/store";
import type { Question, VivaSession } from "@/types/viva";

function attachRemaining(session: VivaSession, candidates: Question[]) {
  const asked = new Set(session.questions.map((q) => normalizePrompt(q.prompt)));
  const slots = session.config.questionCount - session.questions.length;
  session.upcoming = candidates.filter((q) => !asked.has(normalizePrompt(q.prompt))).slice(0, slots);
}

export function scheduleQuestions(owner: string, session: VivaSession, material: string) {
  if (session.mode !== "ai" || session.config.questionCount <= 1) return;
  after(async () => {
    try {
      const candidates = await prepareQuestions(session, material);
      if (!candidates.length) return;
      // The student may have answered, ended the viva or deleted their workspace.
      for (let attempt = 0; attempt < 2; attempt++) {
        const snapshot = await readWorkspace(owner);
        const active = snapshot.data.sessions.find((s) => s.id === session.id);
        if (!active || active.completedAt || active.upcoming?.length ||
            active.questions.length >= active.config.questionCount) return;
        attachRemaining(active, candidates);
        if (await saveWorkspace(owner, snapshot)) return;
      }
    } catch {
      // This is optional work. Normal per-turn generation is still available.
      console.warn("[examiner] Could not prepare questions in advance");
    }
  });
}

// If preparation finished during grading, commit the already graded answer once
// against the new revision. Never replace a different answer or a completed viva.
export async function saveProgress(
  owner: string,
  snapshot: Awaited<ReturnType<typeof readWorkspace>>,
  session: VivaSession,
  activeQuestionId: string,
) {
  if (session.completedAt) delete session.upcoming;
  if (await saveWorkspace(owner, snapshot)) return true;
  const latest = await readWorkspace(owner);
  const index = latest.data.sessions.findIndex((s) => s.id === session.id);
  const active = latest.data.sessions[index];
  if (!active || active.completedAt || active.questions.at(-1)?.id !== activeQuestionId) return false;
  if (session.completedAt) {
    const report = snapshot.data.reports.find((r) => r.sessionId === session.id);
    if (!report) return false;
    latest.data.reports.unshift(report);
  } else if (active.upcoming?.length) {
    attachRemaining(session, active.upcoming);
  }
  latest.data.sessions[index] = session;
  return saveWorkspace(owner, latest);
}
