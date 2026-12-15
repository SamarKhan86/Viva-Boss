import assert from "node:assert/strict";
import test from "node:test";
import { buildDashboard } from "../../lib/analytics/dashboard.ts";
import { makeReport } from "../../lib/analytics/report.ts";

const calendar = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" });
const now = new Date("2026-12-15T07:00:00Z");

function report(id: string, completedAt: string, score: number, topic = "DBMS") {
  return makeReport({
    id, completedAt, startedAt: new Date(Date.parse(completedAt) - 40_000).toISOString(),
    mode: "simulation", config: { topic, difficulty: "foundation", questionCount: 1 },
    questions: [{ id, topic: "Core concept", prompt: "Explain." }],
    evaluations: [{
      questionId: id, answer: "private", modelAnswer: "model", verdict: score >= 80 ? "correct" : "incorrect",
      scores: { clarity: score, conceptualUnderstanding: score, technicalAccuracy: score, completeness: score },
      revision: "Practise " + id, feedback: "feedback",
    }],
  }, "report-" + id);
}

test("empty and unattempted vivas contribute no scores, streak or recommendations", () => {
  const empty = buildDashboard({ reports: [], materials: [] }, calendar, now);
  const ended = { ...report("early", now.toISOString(), 0), attempted: 0, reviews: [] };
  assert.deepEqual(buildDashboard({ reports: [ended], materials: [] }, calendar, now), empty);
  assert.equal(empty.overview.streakDays, 0);
  assert.equal(empty.overview.sessionsCompleted, 0);
  assert.ok(empty.overview.scoreTrend.every((week) => week.score === null));
  assert.deepEqual(empty.revision, []);
});

test("local Mondays, skipped weeks, zero scores and repeat attempts use calendar days", () => {
  const reports = [
    report("sun", "2026-12-13T18:29:00Z", 0),
    report("mon", "2026-12-13T18:31:00Z", 50),
    report("later", "2026-12-14T08:30:00Z", 100),
    report("old", "2026-10-04T08:30:00Z", 90, "Networks"),
  ];
  const dashboard = buildDashboard({ reports, materials: [] }, calendar, now);
  const { overview } = dashboard;
  assert.equal(overview.averageScore, 60);
  assert.equal(overview.sessionsCompleted, 4);
  assert.equal(overview.minutesPractised, 3);
  assert.equal(overview.streakDays, 2);
  assert.deepEqual(overview.scoreTrend.map((week) => week.score), [null, null, null, null, 0, 75]);
  assert.equal(dashboard.recentSessions[0].id, "report-later");
  assert.deepEqual(dashboard.weakTopics, [{ topic: "Core concept", vivaTopic: "DBMS", attempts: 3, score: 50 }]);
  assert.equal(dashboard.revision[0].reportId, "report-mon");
  assert.equal(buildDashboard({ reports, materials: [] }, calendar, new Date("2026-12-16")).overview.streakDays, 0);
});
