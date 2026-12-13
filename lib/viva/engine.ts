import { z } from "zod";
import { config, type State, type Evaluation } from "../../types/viva";
import { generate, evaluate, support, type Context } from "../ai/examiner";
import { getMaterialContext } from "../documents/material";
import { insert, read, save } from "./store";
import { Fault } from "./error";

function context(s: State): Context {
  const { materialId, topic } = s.settings;
  if (!materialId) return { sources: [] };
  const { sources, language, kind } = getMaterialContext(materialId, topic, {
    chunk: s.current?.source?.chunk,
    used: s.turns.flatMap((t) =>
      t.question.source ? [t.question.source.chunk] : [],
    ),
  });
  const ctx = { sources, language, kind };
  if (!ctx.sources.length) throw new Fault(422, "no_matching_context");
  return ctx;
}
async function next(s: State) {
  const q = await generate(s, context(s));
  if (!s.plan.length) s.plan = [...new Set([q.concept, ...q.plan])];
  const { materialId } = s.settings;
  const source =
    q.source && materialId
      ? {
          materialId,
          chunk: q.source.chunk,
          page: q.source.page,
          section: q.source.section,
        }
      : undefined;
  s.current = {
    questionId: crypto.randomUUID(),
    text: q.text,
    concept: q.concept,
    difficulty: s.difficulty,
    source,
  };
}
function view(s: State, evaluation?: Evaluation, message?: string) {
  const covered = [
    ...new Set(
      s.turns.filter((t) => t.answer !== null).map((t) => t.question.concept),
    ),
  ];
  const uncovered = s.plan.filter((c) => !covered.includes(c));
  const practice = s.settings.mode === "practice";
  const report = s.ended
    ? {
        reason: s.ended,
        turns: s.turns,
        covered,
        uncovered,
        misconceptions: [
          ...new Set(
            s.turns.flatMap((t) => t.evaluation?.misconceptions ?? []),
          ),
        ],
        overallScore: s.turns.length
          ? Math.round(
              s.turns.reduce(
                (n, t) => n + (t.evaluation?.overallScore ?? 0),
                0,
              ) / s.turns.length,
            )
          : null,
      }
    : undefined;
  return {
    provider: s.settings.demo ? "SIMULATED_DEMO" : "openai",
    sessionId: s.sessionId,
    status: s.ended ? "completed" : "active",
    expiresAt: s.expiresAt,
    progress: s.turns.length,
    questionCount: s.settings.questionCount,
    question: s.current,
    message,
    evaluation: practice ? evaluation : undefined,
    report,
  };
}
export async function start(body: unknown) {
  const settings = config.parse(body);
  const s: State = {
    sessionId: crypto.randomUUID(),
    settings,
    turns: [],
    current: null,
    plan: [],
    difficulty: settings.difficulty,
    expiresAt: 0,
  };
  await next(s);
  s.expiresAt = Date.now() + settings.durationSeconds * 1000;
  insert("session", s.sessionId, s);
  return view(s);
}
const session = z.strictObject({ sessionId: z.uuid() });
const question = session.extend({ questionId: z.uuid() });
const answer = question.extend({
  action: z.enum(["answer", "hint", "clarify"]).default("answer"),
  answer: z.string().trim().min(1).max(4000).optional(),
});
export async function advance(
  operation: "answer" | "skip" | "finish",
  body: unknown,
) {
  const { sessionId } = session.strip().parse(body);
  const { value: s, version } = read<State>("session", sessionId);
  function finish(reason: State["ended"]) {
    s.current = null;
    s.ended = reason;
    save(sessionId, version, s);
    return view(s, s.turns.at(-1)?.evaluation ?? undefined);
  }
  if (operation === "finish") {
    session.parse(body);
    return s.ended
      ? view(s)
      : finish(Date.now() >= s.expiresAt ? "timeout" : "manual");
  }
  const input =
    operation === "answer"
      ? answer.parse(body)
      : { ...question.parse(body), action: "skip" as const, answer: undefined };
  if (!s.current || s.current.questionId !== input.questionId)
    throw new Fault(409, "stale_question");
  if (Date.now() >= s.expiresAt) return finish("timeout");
  let evaluation: Evaluation | undefined;
  if (input.action === "hint" || input.action === "clarify") {
    if (input.action === "hint" && s.settings.mode !== "practice")
      throw new Fault(403, "hints_disabled");
    const message = await support(s, context(s), input.action, input.answer);
    if (Date.now() >= s.expiresAt) return finish("timeout");
    if (read<State>("session", sessionId).version !== version)
      throw new Fault(409, "stale_question");
    return view(s, undefined, message);
  }
  if (input.action === "answer") {
    if (!input.answer) throw new Fault(400, "answer_required");
    evaluation = await evaluate(s, context(s), input.answer);
    s.difficulty = evaluation.recommendedDifficulty;
  }
  s.turns.push({
    question: s.current,
    answer: input.answer ?? null,
    evaluation: evaluation ?? null,
  });
  s.current = null;
  if (s.turns.length >= s.settings.questionCount) return finish("count");
  if (Date.now() >= s.expiresAt) return finish("timeout");
  await next(s);
  if (Date.now() >= s.expiresAt) return finish("timeout");
  save(sessionId, version, s);
  return view(s, evaluation);
}
