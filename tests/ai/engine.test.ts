import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { identity, read, save, limit } from "../../lib/viva/store";
import { start, advance } from "../../lib/viva/engine";
import { upload } from "../../lib/documents/material";
import { POST } from "../../app/api/viva/start/route";
import type { State } from "../../types/viva";
process.env.VIVA_DATA_DIR = mkdtempSync(join(tmpdir(), "viva-ai-"));
const setup = { subject: "DSA", topic: "Stacks", questionCount: 2, demo: true };
const ids = (s: Awaited<ReturnType<typeof start>>) => ({
  sessionId: s.sessionId,
  questionId: s.question!.questionId,
});
const run = (name: string, fn: () => Promise<void>) =>
  test(name, () => identity.run("student", fn));
run(
  "exam redacts grading until completion and supports clarification without consuming a turn",
  async () => {
    const s = await start({ ...setup, mode: "examination" });
    assert.equal(s.provider, "SIMULATED_DEMO");
    await assert.rejects(
      advance("answer", { ...ids(s), action: "hint" }),
      /hints_disabled/,
    );
    const clarify = await advance("answer", {
      ...ids(s),
      action: "clarify",
      answer: "Which operation?",
    });
    assert.deepEqual(ids(clarify), ids(s));
    const a = await advance("answer", { ...ids(s), answer: "LIFO" });
    assert.equal(a.question!.difficulty, "easy");
    assert.doesNotMatch(
      JSON.stringify(a),
      /evaluation|modelAnswer|feedback|rubric|report/,
    );
    await assert.rejects(
      advance("answer", { ...ids(s), answer: "again" }),
      /stale/,
    );
    const b = await advance("skip", ids(a));
    assert.equal(b.report!.turns[0].evaluation!.overallScore, 8);
    assert.equal(b.report!.overallScore, 4);
    assert.deepEqual(
      (await advance("finish", { sessionId: s.sessionId })).report,
      b.report,
    );
  },
);
run(
  "practice gives hints and immediate adaptive grading, concurrent writes advance once",
  async () => {
    const s = await start(setup);
    assert.ok((await advance("answer", { ...ids(s), action: "hint" })).message);
    const submit = () =>
      advance("answer", {
        ...ids(s),
        answer: "one two three four five six seven eight nine ten",
      });
    const both = await Promise.allSettled([submit(), submit()]);
    assert.equal(both.filter((x) => x.status === "rejected").length, 1);
    const result = both.find((x) => x.status === "fulfilled")!.value;
    assert.equal(result.evaluation!.overallScore, 80);
    assert.equal(result.question!.difficulty, "hard");
    assert.equal(result.progress, 1);
  },
);
run("owner and expiry enforced before processing", async () => {
  const s = await start(setup);
  await assert.rejects(
    identity.run("other", () => advance("finish", { sessionId: s.sessionId })),
    /not_found/,
  );
  const { value, version } = read<State>("session", s.sessionId);
  save(s.sessionId, version, { ...value, expiresAt: Date.now() - 1 });
  const a = await advance("answer", { ...ids(s), answer: "late" });
  assert.equal(a.report!.reason, "timeout");
  assert.equal(a.progress, 0);
});
const q = {
  text: "What is LIFO?",
  plan: ["order", "push"],
  concept: "order",
  chunk: 0,
  evidence: "Stacks follow LIFO",
};
const grade = {
  rubric: { accuracy: 100, understanding: 90, completeness: 70, clarity: 50 },
  correctConcepts: ["order"],
  missingConcepts: ["example"],
  misconceptions: [],
  topicTags: ["DSA"],
  feedback: "Add an example.",
  modelAnswer: "Last in, first out.",
};
test("mock OpenAI transport validates evidence and rubric, retries duplicates and preserves state on failure", async (t) => {
  process.env.OPENAI_API_KEY = "test-only";
  const replies: unknown[] = [
    { ...q, evidence: "invented" },
    q,
    { ...grade, rubric: { ...grade.rubric, accuracy: 110 } },
    grade,
    q,
    { ...q, text: "How does push change the stack?", concept: "push" },
  ];
  const requests: any[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (_: string, options: RequestInit) => {
      const body = JSON.parse(String(options.body));
      assert.equal(body.response_format.json_schema.strict, true);
      requests.push(JSON.parse(body.messages[1].content));
      return Response.json({
        choices: [
          {
            finish_reason: "stop",
            message: { content: JSON.stringify(replies.shift()) },
          },
        ],
      });
    },
  );
  await identity.run("live", async () => {
    const { materialId } = await upload({
      content: "Stacks follow LIFO. Push adds an item.",
    });
    const begin = () => start({ ...setup, demo: false, materialId });
    await assert.rejects(begin(), /unsupported_source/);
    const s = await begin();
    const submit = () =>
      advance("answer", { ...ids(s), answer: "Last added leaves first." });
    await assert.rejects(submit(), /invalid_ai_response/);
    const a = await submit();
    assert.equal(a.evaluation!.overallScore, 86);
    assert.equal(requests.at(-1).difficulty, "hard");
    assert.equal(
      requests.at(-1).data.recent[0].answer,
      "Last added leaves first.",
    );
    assert.equal(requests.at(-1).data.rejected, q.text);
    assert.equal(a.question!.source!.materialId, materialId);
  });
});
test("HTTP validation, missing credentials, private cookie and rate limit", async () => {
  delete process.env.OPENAI_API_KEY;
  const post = (body: unknown) =>
    POST(
      new Request("https://example.org/api/viva/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
  assert.equal((await post({})).status, 400);
  assert.equal((await post({ ...setup, demo: false })).status, 503);
  const r = await post(setup);
  assert.equal(r.status, 200);
  assert.match(
    r.headers.get("set-cookie")!,
    /HttpOnly.*SameSite=Strict.*Secure/,
  );
  limit("test", 1);
  assert.throws(() => limit("test", 1), /rate_limited/);
});
