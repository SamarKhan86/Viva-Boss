import assert from "node:assert/strict";
import test from "node:test";
import { buildDashboard } from "../../lib/analytics/dashboard.ts";
import { makeReport } from "../../lib/analytics/report.ts";
import type { AnswerEvaluation, VivaSession } from "../../types/viva.ts";

const completed: VivaSession = {
  id: "session",
  config: { topic: "DBMS joins", difficulty: "foundation", questionCount: 3 },
  mode: "simulation",
  startedAt: "2026-12-13T06:30:00.000Z",
  completedAt: "2026-12-13T06:31:07.000Z",
  questions: [
    { id: "first", topic: "Joins", prompt: "What is a LEFT JOIN?" },
    { id: "second", topic: "Joins", prompt: "What happens to unmatched rows?" },
    { id: "unattempted", topic: "Aggregation", prompt: "Explain COUNT." },
  ],
  evaluations: [
    { questionId: "first", answer: "Keeps left rows", verdict: "partial", scores: { technicalAccuracy: 70, conceptualUnderstanding: 60, completeness: 50, clarity: 80 }, feedback: "Describe the unmatched rows.", modelAnswer: "Use NULL for missing entries.", revision: "Review unmatched rows." },
    { questionId: "second", answer: "NULL", verdict: "correct", scores: { technicalAccuracy: 100, conceptualUnderstanding: 100, completeness: 100, clarity: 90 }, feedback: "Correct.", modelAnswer: "The right columns are NULL.", revision: "" },
  ] satisfies AnswerEvaluation[],
};

test("reports aggregate answered questions and separate the four dimensions", () => {
  const report = makeReport(completed, "report");
  assert.equal(report.sessionId, completed.id);
  assert.equal(report.attempted, 2);
  assert.equal(report.durationSeconds, 67);
  assert.equal(report.overallScore, 81);
  assert.deepEqual(report.dimensions, { technicalAccuracy: 85, conceptualUnderstanding: 80, completeness: 75, clarity: 85 });
  assert.deepEqual(report.verdicts, { correct: 1, partial: 1, incorrect: 0 });
  assert.deepEqual(report.topics, [{ topic: "Joins", score: 81, attempted: 2 }]);
  assert.deepEqual(report.recommendations, ["Review unmatched rows."]);
});

test("an unfinished session cannot generate a report", () => {
  assert.throws(() => makeReport({ ...completed, completedAt: undefined }, "report"), /session must be complete/i);
});

test("overall score uses exactly the four rubric dimensions", () => {
  const copy = structuredClone(completed);
  Object.assign(copy.evaluations[0].scores, { experimental: 0 });
  assert.equal(makeReport(copy, "report").overallScore, 81);
});

test("dashboard and report agree on topic scores when one answer has an extra score field", () => {
  const copy = structuredClone(completed);
  Object.assign(copy.evaluations[0].scores, { experimental: 0 });
  const report = makeReport(copy, "report");
  const calendar = new Intl.DateTimeFormat("sv-SE", { timeZone: "UTC" });
  const dashboard = buildDashboard({ reports: [report], materials: [] }, calendar, new Date(report.completedAt));

  assert.equal(report.topics[0].score, 81);
  assert.equal(dashboard.weakTopics[0].score, report.topics[0].score);
});

test("invalid rubric values cannot enter a report", () => {
  for (const score of [NaN, -1, 101]) {
    const copy = structuredClone(completed);
    copy.evaluations[0].scores.clarity = score;
    assert.throws(() => makeReport(copy, "report"), /invalid rubric score/i);
  }
});
