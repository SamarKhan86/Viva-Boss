// Bridges the live voice exam's /api/viva/* contract onto the analytics session engine,
// so voice exams get analytics questions, grading, model answers and stored reports.
import { randomUUID } from "node:crypto";
import { HttpError, workspaceOwner } from "@/lib/api";
import { makeReport } from "@/lib/analytics/report";
import { evaluate, firstQuestion } from "@/lib/exam";
import { hasAiProvider } from "@/lib/ai/providers";
import { saveProgress, scheduleQuestions } from "@/lib/viva/preparation";
import { readWorkspace, saveWorkspace } from "@/lib/storage/store";
import type { AnswerEvaluation, Question, VivaSession } from "@/types/viva";
import type { VivaConfig as ExamConfig, VivaFeedback, VivaQuestion } from "@/types/exam";

const toAnalytics = { easy: "foundation", medium: "intermediate", hard: "advanced" } as const;
const toExam = { foundation: "easy", intermediate: "medium", advanced: "hard" } as const;

function examQuestion(session: VivaSession, q: Question): VivaQuestion {
  return {
    id: q.id,
    index: session.questions.findIndex(({ id }) => id === q.id),
    text: q.prompt,
    difficulty: q.difficulty ?? toExam[session.config.difficulty],
    topicTag: q.topic,
    isSimulated: session.mode === "simulation",
  };
}

function examFeedback(e: AnswerEvaluation): VivaFeedback {
  const scores = Object.values(e.scores);
  const average = scores.reduce((a, b) => a + b, 0) / scores.length;
  return {
    score: Math.round(average / 10), // the exam UI scores out of 10
    summary: e.feedback,
    strengths: e.examiner?.correctConcepts ?? [],
    improvements: [e.revision, ...(e.examiner?.missingConcepts ?? [])].filter(Boolean),
  };
}

async function load(sessionId: string) {
  const owner = await workspaceOwner();
  const snapshot = await readWorkspace(owner);
  const session = snapshot.data.sessions.find(({ id }) => id === sessionId);
  if (!session) throw new HttpError(404, "Viva session not found.");
  return { owner, snapshot, session };
}

export async function startExam(config: ExamConfig) {
  const owner = await workspaceOwner(true);
  const snapshot = await readWorkspace(owner);
  if (snapshot.data.sessions.length >= 50) throw new HttpError(409, "Delete history before starting more than 50 sessions.");
  const session: VivaSession = {
    id: randomUUID(),
    config: {
      topic: config.topic.trim().slice(0, 120) || "General viva",
      difficulty: toAnalytics[config.difficulty] ?? "intermediate",
      questionCount: Math.min(20, Math.max(1, Math.round(config.totalQuestions) || 5)),
    },
    mode: hasAiProvider() ? "ai" : "simulation",
    startedAt: new Date().toISOString(),
    questions: [],
    evaluations: [],
  };
  session.questions.push(await firstQuestion(session, ""));
  snapshot.data.sessions.push(session);
  if (!(await saveWorkspace(owner, snapshot))) throw new HttpError(409, "The workspace changed. Try starting again.");
  scheduleQuestions(owner, session, "");
  const question = session.questions[0];
  return {
    sessionId: session.id,
    question: examQuestion(session, question),
    totalQuestions: session.config.questionCount,
    timeLimitSeconds: config.timeLimitSeconds,
    isSimulated: session.mode === "simulation",
  };
}

function answerResult(session: VivaSession, evaluation: AnswerEvaluation) {
  const next = session.completedAt ? null : session.questions.at(-1);
  return {
    completed: !next,
    nextQuestion: next ? examQuestion(session, next) : null,
    feedback: examFeedback(evaluation),
    isSimulated: session.mode === "simulation",
  };
}

export async function answerExam(sessionId: string, questionId: string, answer: string) {
  const { owner, snapshot, session } = await load(sessionId);
  // A slow response can be lost after the server has already committed this turn.
  const last = session.evaluations.at(-1);
  if (last?.questionId === questionId && last.answer === answer) return answerResult(session, last);
  const current = session.questions.at(-1);
  if (!current || current.id !== questionId || session.completedAt) throw new HttpError(409, "This question is no longer active.");
  const { evaluation, next } = await evaluate(session, current, answer, "");
  session.evaluations.push(evaluation);
  if (next) session.questions.push(next);
  else finalize(snapshot.data, session);
  if (!(await saveProgress(owner, snapshot, session, questionId))) throw new HttpError(409, "The workspace changed. Retry your answer.");
  return answerResult(session, evaluation);
}

function finalize(data: Awaited<ReturnType<typeof readWorkspace>>["data"], session: VivaSession) {
  session.completedAt = new Date().toISOString();
  // Drop an unanswered trailing question so the report covers only what was answered.
  session.questions = session.questions.filter((q) => session.evaluations.some((e) => e.questionId === q.id));
  const report = makeReport(session, randomUUID());
  data.reports.unshift(report);
  return report.id;
}

export async function finishExam(sessionId: string) {
  const { owner, snapshot, session } = await load(sessionId);
  let reportId = snapshot.data.reports.find((r) => r.sessionId === sessionId)?.id;
  if (!reportId) {
    const activeQuestionId = session.questions.at(-1)?.id;
    if (!activeQuestionId) throw new HttpError(409, "This viva has no active question.");
    reportId = finalize(snapshot.data, session);
    if (!(await saveProgress(owner, snapshot, session, activeQuestionId))) throw new HttpError(409, "The workspace changed. Try finishing again.");
  }
  return { sessionId, completed: true, reportUrl: `/report/${reportId}`, isSimulated: session.mode === "simulation" };
}
