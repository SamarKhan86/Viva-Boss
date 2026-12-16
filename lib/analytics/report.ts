import { dimensions, type Dimension, type FinalReport, type VivaSession } from "../../types/viva.ts";

function average(values: number[]) {
  return values.length ? Math.round(values.reduce((total, score) => total + score, 0) / values.length) : 0;
}

export const dimensionLabels: Record<Dimension, string> = {
  technicalAccuracy: "Technical accuracy",
  conceptualUnderstanding: "Conceptual understanding",
  completeness: "Answer completeness",
  clarity: "Explanation clarity",
};

export function makeReport(session: VivaSession, reportId: string): FinalReport {
  if (!session.completedAt) throw new Error("Session must be complete.");
  const evaluations = new Map(session.evaluations.map((entry) => [entry.questionId, entry]));
  const reviews = session.questions.flatMap((question) => {
    const evaluation = evaluations.get(question.id);
    return evaluation ? [{ question, evaluation }] : [];
  });
  const verdicts = { correct: 0, partial: 0, incorrect: 0 };
  const byTopic = new Map<string, number[]>();
  for (const { question, evaluation } of reviews) {
    if (dimensions.some((key) => {
      const value = evaluation.scores[key];
      return !Number.isFinite(value) || value < 0 || value > 100;
    })) throw new Error("Invalid rubric score.");
    verdicts[evaluation.verdict]++;
    const scores = byTopic.get(question.topic) ?? [];
    scores.push(...dimensions.map((key) => evaluation.scores[key]));
    byTopic.set(question.topic, scores);
  }
  const totals = Object.fromEntries(dimensions.map((key) => [
    key,
    average(reviews.map(({ evaluation }) => evaluation.scores[key])),
  ])) as Record<Dimension, number>;

  return {
    id: reportId,
    sessionId: session.id,
    topic: session.config.topic,
    mode: session.mode,
    completedAt: session.completedAt,
    durationSeconds: Math.max(0, Math.round((Date.parse(session.completedAt) - Date.parse(session.startedAt)) / 1000)),
    overallScore: average(reviews.flatMap(({ evaluation }) => dimensions.map((key) => evaluation.scores[key]))),
    attempted: reviews.length,
    verdicts,
    dimensions: totals,
    topics: Array.from(byTopic, ([topic, scores]) => ({ topic, score: average(scores), attempted: scores.length / dimensions.length })),
    strengths: [...new Set(reviews.filter(({ evaluation }) => evaluation.verdict === "correct").map(({ question }) => question.topic))],
    weaknesses: [...new Set(reviews.filter(({ evaluation }) => evaluation.verdict !== "correct").map(({ question }) => question.topic))],
    recommendations: [...new Set(reviews.map(({ evaluation }) => evaluation.revision).filter(Boolean))],
    reviews,
  };
}
