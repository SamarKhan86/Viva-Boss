import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { answerExam, finishExam, startExam } from "@/lib/viva/bridge";
import { scheduleQuestions } from "@/lib/viva/preparation";
import type { readWorkspace } from "@/lib/storage/store";

const { after, create } = vi.hoisted(() => ({ after: vi.fn(), create: vi.fn() }));
vi.mock("next/server", () => ({ after }));
vi.mock("@/lib/api", () => ({
  workspaceOwner: async () => "owner",
  HttpError: class extends Error {},
}));
vi.mock("openai", () => ({
  default: class { chat = { completions: { create } }; },
}));

type Snapshot = Awaited<ReturnType<typeof readWorkspace>>;
let stored: Snapshot;
vi.mock("@/lib/storage/store", () => ({
  readWorkspace: async () => structuredClone(stored),
  saveWorkspace: async (_owner: string, snapshot: Snapshot) => {
    if (snapshot.revision !== stored.revision) return false;
    stored = structuredClone({ ...snapshot, revision: crypto.randomUUID() });
    return true;
  },
}));

const config = {
  subject: "Databases", topic: "SQL", difficulty: "easy", totalQuestions: 3,
  mode: "exam", language: "en-IN", timeLimitSeconds: 120,
} as const;
const first = { text: "What is a join?", concept: "Joins", plan: ["Joins", "Keys", "Nulls"] };
const easy = { text: "What is a key?", concept: "Keys", difficulty: "easy" };
const medium = { text: "How does a join handle nulls?", concept: "Nulls", difficulty: "medium" };
const grade = {
  rubric: { accuracy: 90, understanding: 90, completeness: 90, clarity: 90 },
  correctConcepts: ["Joins"], missingConcepts: [], misconceptions: [], topicTags: ["SQL"],
  modelAnswer: "It combines rows.", feedback: "Good.",
};
const reply = (value: unknown) => ({
  choices: [{ finish_reason: "stop", message: { content: JSON.stringify(value) } }],
});
const runBackground = () => after.mock.calls[0][0]();

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test-primary");
  vi.stubEnv("GROQ_API_KEY", "test-backup");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  stored = { revision: null, data: { sessions: [], reports: [], materials: [] } };
  after.mockClear();
  create.mockReset().mockResolvedValueOnce(reply(first));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("returns question one first, then grades each turn with no further generation calls", async () => {
  const start = await startExam(config);
  expect(create).toHaveBeenCalledTimes(1);
  expect(after).toHaveBeenCalledTimes(1);
  expect(start).not.toHaveProperty("upcoming");
  create.mockResolvedValueOnce(reply({ questions: [easy, medium] })).mockResolvedValue(reply(grade));
  await runBackground();
  expect(stored.data.sessions[0].questions).toHaveLength(1);
  expect(stored.data.sessions[0].upcoming).toHaveLength(2);
  const second = await answerExam(start.sessionId, start.question.id, "It combines rows.");
  expect(second.nextQuestion).toMatchObject({ text: medium.text, difficulty: "medium", index: 1 });
  expect(JSON.stringify(second)).not.toContain(easy.text);
  const third = await answerExam(start.sessionId, second.nextQuestion!.id, "Nulls do not match.");
  expect(third.nextQuestion).toMatchObject({ text: easy.text, index: 2 });
  const done = await answerExam(start.sessionId, third.nextQuestion!.id, "A row identifier.");
  expect(done.completed).toBe(true);
  expect(create).toHaveBeenCalledTimes(5);
  expect(stored.data.reports[0].attempted).toBe(3);
  expect(stored.data.sessions[0].upcoming).toBeUndefined();
});

it("uses on-demand generation if the Gemini batch fails without spending Groq quota", async () => {
  const start = await startExam(config);
  create.mockRejectedValueOnce({ status: 503 });
  await runBackground();
  expect(console.warn).toHaveBeenCalledWith(expect.stringMatching(
    /operation=prepare_questions Gemini=failed http=503 .*Groq=skipped reason=background_only/,
  ));
  expect(create).toHaveBeenCalledTimes(2);
  create.mockResolvedValueOnce(reply(grade)).mockResolvedValueOnce(reply({ ...first, text: medium.text }));
  const result = await answerExam(start.sessionId, start.question.id, "Answer");
  expect(result.nextQuestion?.text).toBe(medium.text);
  expect(result.isSimulated).toBe(false);
});

it("recovers a failed follow-up without regrading and replays only identical committed turns", async () => {
  const start = await startExam({ ...config, totalQuestions: 2 });
  create.mockResolvedValueOnce(reply(grade))
    .mockRejectedValueOnce({ status: 503 })
    .mockRejectedValueOnce({ status: 400, code: "json_validate_failed" })
    .mockResolvedValueOnce(reply({ ...first, text: medium.text }));
  const submit = (answer: string) => answerExam(start.sessionId, start.question.id, answer);
  const second = await submit("It combines rows.");
  expect(second.nextQuestion?.text).toBe(medium.text);
  await expect(submit("It combines rows.")).resolves.toEqual(second);
  await expect(submit("Different answer")).rejects.toThrow();
  expect(create).toHaveBeenCalledTimes(5);
  expect(stored.data.sessions[0].evaluations).toHaveLength(1);

  create.mockResolvedValueOnce(reply(grade));
  const finish = () => answerExam(start.sessionId, second.nextQuestion!.id, "Last answer");
  const final = await finish();
  expect(final.completed).toBe(true);
  await expect(finish()).resolves.toEqual(final);
  expect(create).toHaveBeenCalledTimes(6);
  expect(stored.data.reports).toHaveLength(1);
  expect(stored.data.reports[0].attempted).toBe(2);
});

it("keeps the question active if both Groq formats fail", async () => {
  const start = await startExam(config);
  const original = structuredClone(stored);
  create.mockRejectedValueOnce({ status: 503 })
    .mockRejectedValue({ status: 400, code: "json_validate_failed" });
  await expect(answerExam(start.sessionId, start.question.id, "My answer")).rejects.toThrow();
  expect(create).toHaveBeenCalledTimes(4);
  expect(stored).toEqual(original);
});

it("merges a batch saved during grading without repeating the question or losing an answer", async () => {
  const start = await startExam(config);
  create.mockImplementationOnce(async () => {
    await runBackground();
    return reply(grade);
  }).mockResolvedValueOnce(reply({ questions: [medium, easy] }))
    .mockResolvedValueOnce(reply({ ...first, text: medium.text }));
  await answerExam(start.sessionId, start.question.id, "Answer");
  const active = stored.data.sessions[0];
  expect(active.evaluations).toHaveLength(1);
  expect(active.questions.map((q) => q.prompt)).toEqual([first.text, medium.text]);
  expect(active.upcoming?.map((q) => q.prompt)).toEqual([easy.text]);
});

it("does not resurrect completed or deleted sessions when the batch finishes late", async () => {
  const start = await startExam(config);
  create.mockResolvedValue(reply({ questions: [easy, medium] }));
  await finishExam(start.sessionId);
  await runBackground();
  expect(stored.data.sessions[0].upcoming).toBeUndefined();
  expect(stored.data.reports[0].attempted).toBe(0);
  stored.data.sessions = [];
  await runBackground();
  expect(stored.data.sessions).toEqual([]);
});

it("rejects repeats and unsupported excerpts while keeping valid source references", async () => {
  await startExam({ ...config, totalQuestions: 5 });
  const active = stored.data.sessions[0];
  after.mockClear();
  scheduleQuestions("owner", active, "A key identifies a row.");
  const cited = { ...easy, chunk: 0, evidence: "identifies a row" };
  create.mockResolvedValueOnce(reply({ questions: [
    { ...cited, text: first.text }, cited, { ...cited, text: easy.text.toUpperCase() },
    { ...cited, text: medium.text, evidence: "missing" },
  ] }));
  await runBackground();
  expect(stored.data.sessions[0].upcoming).toEqual([expect.objectContaining({ prompt: easy.text, sourceChunk: 0 })]);
});

it("does no background work for single-question or simulated exams", async () => {
  await startExam({ ...config, totalQuestions: 1 });
  vi.stubEnv("GEMINI_API_KEY", "");
  await startExam(config);
  expect(after).not.toHaveBeenCalled();
  expect(create).toHaveBeenCalledTimes(1);
});
