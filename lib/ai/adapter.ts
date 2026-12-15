import { randomUUID } from "node:crypto";
import { HttpError } from "@/lib/api";
import { evaluate, generate, generateRemaining } from "@/lib/ai/examiner";
import { Fault } from "@/lib/viva/error";
import { levels, type Difficulty, type Evaluation, type Source, type State } from "@/types/examiner";
import type { AnswerEvaluation, Question, VivaSession } from "@/types/viva";

const difficultyMap = { foundation: "easy", intermediate: "medium", advanced: "hard" } as const;

function sourcesFor(material: string): Source[] {
  if (!material) return [];
  const sources: Source[] = [];
  for (let offset = 0; offset < material.length; offset += 4000) {
    sources.push({ text: material.slice(offset, offset + 4000), page: 1, section: "Extracted notes", chunk: sources.length });
  }
  return sources;
}

function asExaminerQuestion(question: Question, difficulty: Difficulty) {
  return { questionId: question.id, text: question.prompt, concept: question.topic, difficulty: question.difficulty ?? difficulty };
}

function weightedScore(assessment: AnswerEvaluation) {
  const { technicalAccuracy, conceptualUnderstanding, completeness, clarity } = assessment.scores;
  return Math.round((4 * technicalAccuracy + 3 * conceptualUnderstanding + 2 * completeness + clarity) / 10);
}

function stateFor(session: VivaSession, current: Question | null, difficulty: Difficulty): State {
  const { topic, questionCount, materialId } = session.config;
  return {
    sessionId: session.id,
    settings: { subject: "Lab viva", topic, questionCount, difficulty, durationSeconds: 600, personality: "adaptive", mode: "practice", demo: false, misconceptions: [], materialId },
    current: current ? asExaminerQuestion(current, difficulty) : null,
    difficulty,
    expiresAt: 0,
    plan: session.examinerPlan ?? [],
    turns: session.evaluations.flatMap((evaluation) => {
      const question = session.questions.find(({ id }) => id === evaluation.questionId);
      if (!question) return [];
      const { technicalAccuracy, conceptualUnderstanding, completeness, clarity } = evaluation.scores;
      const previous: Evaluation = {
        rubric: { accuracy: technicalAccuracy, understanding: conceptualUnderstanding, completeness, clarity },
        correctConcepts: evaluation.examiner?.correctConcepts ?? [],
        missingConcepts: evaluation.examiner?.missingConcepts ?? [],
        misconceptions: evaluation.examiner?.misconceptions ?? [],
        topicTags: [question.topic],
        overallScore: weightedScore(evaluation),
        recommendedDifficulty: difficulty,
        modelAnswer: evaluation.modelAnswer,
        feedback: evaluation.feedback,
      };
      return [{ question: asExaminerQuestion(question, difficulty), answer: evaluation.answer, evaluation: previous }];
    }),
  };
}

function generationSources(sources: Source[], index: number) {
  return sources.length ? Array.from({ length: Math.min(3, sources.length) }, (_, offset) => sources[(index + offset) % sources.length]) : [];
}

export async function prepareQuestions(session: VivaSession, material: string): Promise<Question[]> {
  const difficulty = session.examinerDifficulty ?? difficultyMap[session.config.difficulty];
  const candidates = await generateRemaining(
    stateFor(session, null, difficulty),
    { sources: sourcesFor(material) },
    session.questions[0].prompt,
    session.config.questionCount - 1,
  );
  return candidates.map((q) => ({
    id: randomUUID(), topic: q.concept, prompt: q.text, difficulty: q.difficulty,
    sourceChunk: "chunk" in q ? q.chunk : undefined,
  }));
}

async function nextQuestion(session: VivaSession, material: string, difficulty: Difficulty) {
  if (session.upcoming?.length) {
    const distance = (q: Question) => Math.abs(levels.indexOf(q.difficulty ?? difficulty) - levels.indexOf(difficulty));
    const best = session.upcoming.reduce((a, b) => distance(b) < distance(a) ? b : a);
    session.upcoming = session.upcoming.filter((q) => q.id !== best.id);
    session.examinerDifficulty = best.difficulty ?? difficulty;
    return best;
  }
  const result = await generate(stateFor(session, null, difficulty), {
    sources: generationSources(sourcesFor(material), session.evaluations.length),
  });
  session.examinerPlan = result.plan;
  session.examinerDifficulty = difficulty;
  return { id: randomUUID(), topic: result.concept, prompt: result.text, difficulty, sourceChunk: result.source?.chunk };
}

function examinerUnavailable(error: unknown) {
  if (error instanceof Fault && error.message === "ai_timeout") {
    return new HttpError(504, "The AI examiner timed out. Retry to continue this viva.");
  }
  return new HttpError(502, "The AI examiner did not respond. Retry or start a simulated practice session.");
}

export async function firstLiveQuestion(session: VivaSession, material: string) {
  try {
    return await nextQuestion(session, material, difficultyMap[session.config.difficulty]);
  } catch (error) {
    throw examinerUnavailable(error);
  }
}

export async function evaluateLive(session: VivaSession, question: Question, answer: string, material: string, needsNext: boolean) {
  try {
    const difficulty = question.difficulty ?? session.examinerDifficulty ?? difficultyMap[session.config.difficulty];
    const sources = sourcesFor(material).filter(({ chunk }) => chunk === question.sourceChunk);
    const assessment = await evaluate(stateFor(session, question, difficulty), { sources }, answer);
    const evaluation: AnswerEvaluation = {
      questionId: question.id,
      answer,
      verdict: assessment.overallScore >= 80 ? "correct" : assessment.overallScore >= 50 ? "partial" : "incorrect",
      scores: {
        technicalAccuracy: assessment.rubric.accuracy,
        conceptualUnderstanding: assessment.rubric.understanding,
        completeness: assessment.rubric.completeness,
        clarity: assessment.rubric.clarity,
      },
      feedback: assessment.feedback,
      modelAnswer: assessment.modelAnswer,
      revision: assessment.missingConcepts.length ? "Review " + assessment.missingConcepts.join(", ") + "." : "",
      examiner: {
        correctConcepts: assessment.correctConcepts,
        missingConcepts: assessment.missingConcepts,
        misconceptions: assessment.misconceptions,
      },
    };
    const updated = { ...session, evaluations: [...session.evaluations, evaluation] };
    const next = needsNext ? await nextQuestion(updated, material, assessment.recommendedDifficulty) : null;
    session.examinerPlan = updated.examinerPlan;
    session.examinerDifficulty = next?.difficulty ?? assessment.recommendedDifficulty;
    session.upcoming = next ? updated.upcoming : undefined;
    return { evaluation, next };
  } catch (error) {
    throw examinerUnavailable(error);
  }
}
