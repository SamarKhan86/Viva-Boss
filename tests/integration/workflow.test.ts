import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import type { DashboardData } from "../../types/frontend.ts";
import type { FinalReport, SessionProgress } from "../../types/viva.ts";

const base = process.env.VIVA_TEST_URL;

test("PDF upload, adaptive exam, private report, replay and deletion", { skip: !base }, async () => {
  const practice = await fetch(base + "/practice");
  assert.equal(practice.status, 200);
  assert.match(await practice.text(), /lab viva/i);

  const init = await fetch(base + "/api/workspace");
  assert.equal(init.status, 200);
  const cookie = init.headers.get("set-cookie")!.split(";")[0];
  const headers = { cookie, "Content-Type": "application/json" };
  async function dashboard(ownerCookie: string) {
    const response = await fetch(base + "/api/dashboard?timeZone=Asia%2FKolkata", { headers: { cookie: ownerCookie } });
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control") ?? "", /private, no-store/);
    return await response.json() as DashboardData;
  }
  const empty = await dashboard(cookie);
  assert.equal(empty.overview.sessionsCompleted, 0);
  const file = new FormData();
  file.append("file", new File([await readFile("public/dbms-joins.pdf")], "dbms-joins.pdf"));
  const upload = await fetch(base + "/api/materials", { method: "POST", headers: { cookie }, body: file });
  assert.equal(upload.status, 201, await upload.clone().text());
  const material = await upload.json() as { materialId: string; characters: number };
  assert.ok(material.characters > 100);
  const materialId = material.materialId;

  const badConfig = await fetch(base + "/api/sessions", {
    method: "POST", headers, body: JSON.stringify({ topic: "" }),
  });
  assert.equal(badConfig.status, 400);

  const session = await fetch(base + "/api/sessions", {
    method: "POST", headers,
    body: JSON.stringify({ topic: "DBMS joins", difficulty: "foundation", questionCount: 2, materialId, practiceOnly: true }),
  });
  assert.equal(session.status, 201, await session.clone().text());
  let progress = await session.json() as SessionProgress;
  assert.equal(progress.mode, "simulation");
  assert.match(progress.question!.prompt, /INNER JOIN/);

  const endpoint = base + "/api/sessions/" + progress.sessionId + "/answers";
  const first = { method: "POST", headers, body: JSON.stringify({ questionId: progress.question!.id, answer: "It keeps all rows from the left table." }) };
  const answer = await fetch(endpoint, first);
  assert.equal(answer.status, 200);
  progress = await answer.json() as SessionProgress;
  assert.match(progress.question!.prompt, /no match/);
  const repeated = await fetch(endpoint, first);
  assert.deepEqual(await repeated.json(), progress);

  const final = await fetch(endpoint, { method: "POST", headers, body: JSON.stringify({ questionId: progress.question!.id, answer: "NULL" }) });
  assert.equal(final.status, 200);
  progress = await final.json() as SessionProgress;
  assert.ok(progress.reportId);
  const url = base + "/api/reports/" + progress.reportId;
  const own = await fetch(url, { headers });
  assert.equal(own.status, 200);
  const report = await own.json() as FinalReport;
  assert.equal(report.attempted, 2);
  assert.equal(report.verdicts.partial, 1);
  assert.equal(report.verdicts.correct, 1);

  const summary = await dashboard(cookie);
  assert.equal(summary.overview.sessionsCompleted, 1);
  assert.equal(summary.overview.averageScore, report.overallScore);
  assert.equal(summary.recentSessions[0].id, report.id);
  assert.equal(summary.weakTopics[0].topic, "Join semantics");
  assert.equal(summary.revision[0].reportId, report.id);
  assert.equal(summary.materials[0].id, materialId);
  assert.ok(!("text" in summary.materials[0]));
  assert.ok(!("reviews" in summary.recentSessions[0]));

  const foreignInit = await fetch(base + "/api/workspace");
  const foreignCookie = foreignInit.headers.get("set-cookie")!.split(";")[0];
  assert.deepEqual(await dashboard(foreignCookie), empty);
  assert.equal((await fetch(url, { headers: { cookie: foreignCookie } })).status, 404);
  assert.equal((await fetch(url)).status, 401);
  assert.equal((await fetch(base + "/report/" + progress.reportId, { headers })).status, 200);
  const history = await fetch(base + "/api/reports", { headers });
  assert.equal((await history.json()).reports.length, 1);
  assert.equal((await fetch(base + "/api/workspace", { method: "DELETE", headers })).status, 200);
  assert.equal((await fetch(url, { headers })).status, 404);
  assert.deepEqual(await dashboard(cookie), empty);
});
