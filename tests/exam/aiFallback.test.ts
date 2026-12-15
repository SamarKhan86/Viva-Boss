import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hasAiProvider } from "@/lib/ai/providers";
import { firstQuestion, evaluate } from "@/lib/exam";
import type { VivaSession } from "@/types/viva";

const { create, client } = vi.hoisted(() => ({ create: vi.fn(), client: vi.fn() }));
vi.mock("openai", () => ({
  default: class {
    constructor(options: unknown) { client(options); }
    chat = { completions: { create } };
  },
}));

function session(): VivaSession {
  return {
    id: "test", mode: "ai", startedAt: new Date().toISOString(),
    config: { topic: "SQL", questionCount: 2, difficulty: "foundation" },
    questions: [], evaluations: [],
  };
}

const question = { text: "What does LEFT JOIN do?", concept: "Joins", plan: ["Joins", "Nulls", "Keys"] };
const grade = {
  rubric: { accuracy: 90, understanding: 90, completeness: 90, clarity: 90 },
  correctConcepts: ["Joins"], missingConcepts: [], misconceptions: [], topicTags: ["SQL"],
  modelAnswer: "Keeps all rows from the left table.", feedback: "Correct.",
};
const reply = (value: unknown) => ({
  choices: [{ finish_reason: "stop", message: { content: JSON.stringify(value) } }],
});
const hanging = () => new Promise(() => {});

describe("examiner fallback", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("GEMINI_API_KEY", "test-primary");
    vi.stubEnv("GROQ_API_KEY", "test-backup");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "info").mockImplementation(() => {});
    create.mockReset();
    client.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("avoids using the backup quota when Gemini responds promptly", async () => {
    create.mockResolvedValueOnce(reply(question));
    expect((await firstQuestion(session(), "")).prompt).toBe(question.text);
    await vi.advanceTimersByTimeAsync(5000);
    expect(create).toHaveBeenCalledTimes(1);
    expect(client).toHaveBeenCalledWith(expect.objectContaining({ apiKey: "test-primary" }));
    expect(console.info).toHaveBeenCalledWith(expect.stringContaining(
      "operation=first_question Gemini=success elapsedMs=0 Groq=not_needed",
    ));
  });

  it.each([404, 429, 503])("calls Groq after Gemini returns HTTP %i and keeps the session in AI mode", async (status) => {
    const viva = session();
    create.mockRejectedValueOnce({ status }).mockResolvedValueOnce(reply(question));
    await expect(firstQuestion(viva, "")).resolves.toMatchObject({ prompt: question.text });
    expect(client).toHaveBeenLastCalledWith(expect.objectContaining({
      apiKey: "test-backup", baseURL: "https://api.groq.com/openai/v1", maxRetries: 0,
    }));
    expect(create.mock.calls[1][0]).toMatchObject({ model: "openai/gpt-oss-20b", reasoning_effort: "low" });
    expect(viva.mode).toBe("ai");
  });

  it("waits for a slow Gemini success without using Groq", async () => {
    create.mockImplementationOnce(() => new Promise((resolve) => {
      setTimeout(() => resolve(reply(question)), 4900);
    }));
    const result = firstQuestion(session(), "");
    await vi.advanceTimersByTimeAsync(4900);
    await expect(result).resolves.toMatchObject({ prompt: question.text });
    expect(create).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("waits for the actual error before calling Groq", async () => {
    create.mockImplementationOnce(() => new Promise((_, reject) => {
      setTimeout(() => reject({ status: 503 }), 3000);
    })).mockResolvedValueOnce(reply(question));
    const result = firstQuestion(session(), "");
    await vi.advanceTimersByTimeAsync(2999);
    expect(create).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toMatchObject({ prompt: question.text });
    expect(create).toHaveBeenCalledTimes(2);
    const failure = String(vi.mocked(console.warn).mock.calls[0][0]);
    expect(failure).toContain("Gemini=failed http=503 code=http_error elapsedMs=3000 Groq=calling");
    const prefix = failure.split(" Gemini=")[0];
    expect(prefix).toMatch(/^\[examiner\] id=[a-f0-9]{8} operation=first_question$/);
    expect(console.info).toHaveBeenCalledWith(`${prefix} Groq=success elapsedMs=0`);
  });

  it("reports the duration of each failed attempt without leaking request or response content", async () => {
    create.mockImplementationOnce(() => new Promise((_, reject) => {
      setTimeout(() => reject({ status: 503, error: { status: "UNAVAILABLE" }, message: "secret notes" }), 120);
    })).mockImplementationOnce(() => new Promise((_, reject) => {
      setTimeout(() => reject({ status: 429, code: "rate_limit_exceeded", message: "secret answer" }), 310);
    }));
    const result = expect(firstQuestion(session(), "secret notes")).rejects.toThrow(/Retry/);
    await vi.advanceTimersByTimeAsync(430);
    await result;
    const logs = vi.mocked(console.warn).mock.calls.flat().join("\n");
    expect(logs).toContain("Gemini=failed http=503 code=UNAVAILABLE elapsedMs=120 Groq=calling");
    expect(logs).toContain("Groq=failed http=429 code=rate_limit_exceeded elapsedMs=310");
    expect(logs).not.toMatch(/secret|test-primary|test-backup|SQL/);
    expect(console.info).not.toHaveBeenCalled();
  });

  it("logs a Groq timeout separately from the Gemini HTTP error", async () => {
    create.mockImplementationOnce(() => new Promise((_, reject) => {
      setTimeout(() => reject({ status: 404 }), 4200);
    })).mockImplementationOnce(hanging);
    const result = expect(firstQuestion(session(), "")).rejects.toThrow(/Retry/);
    await vi.advanceTimersByTimeAsync(5000);
    await result;
    expect(console.warn).toHaveBeenLastCalledWith(expect.stringContaining(
      "Groq=failed http=none code=ai_timeout elapsedMs=800",
    ));
    expect(create).toHaveBeenCalledTimes(2);
  });

  it("explains why an HTTP error did not trigger an unconfigured backup", async () => {
    vi.stubEnv("GROQ_API_KEY", "");
    create.mockRejectedValueOnce({ status: 503 });
    await expect(firstQuestion(session(), "")).rejects.toThrow(/Retry/);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("Groq=skipped reason=missing_key"));
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("attributes an invalid fallback response to Groq without logging model content", async () => {
    create.mockRejectedValueOnce({ status: 503 })
      .mockResolvedValueOnce({ choices: [{ finish_reason: "stop", message: { content: "private response" } }] });
    await expect(firstQuestion(session(), "")).rejects.toThrow(/Retry/);
    expect(console.warn).toHaveBeenLastCalledWith(expect.stringContaining("Groq=failed http=none code=invalid_json"));
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain("private response");
    expect(console.info).not.toHaveBeenCalled();
  });

  it("rejects unsupported evidence without charging a successful HTTP response to Groq", async () => {
    const notes = "LEFT JOIN keeps all rows from the left table.";
    create.mockResolvedValueOnce(reply({ ...question, chunk: 0, evidence: "invented" }));
    await expect(firstQuestion(session(), notes)).rejects.toThrow(/Retry/);
    expect(create).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining(
      "code=invalid_schema elapsedMs=0 Groq=skipped reason=no_http_error",
    ));
    expect(console.info).not.toHaveBeenCalled();
  });

  it("never uses Groq as the primary provider", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    expect(hasAiProvider()).toBe(false);
    await expect(firstQuestion(session(), "")).rejects.toThrow(/Retry/);
    expect(create).not.toHaveBeenCalled();
  });

  it("does not automatically retry a failed Groq request", async () => {
    create.mockRejectedValueOnce({ status: 503 })
      .mockRejectedValueOnce({ status: 400, code: "json_validate_failed" });
    await expect(firstQuestion(session(), "")).rejects.toThrow(/Retry/);
    expect(create).toHaveBeenCalledTimes(2);
  });

  it("returns to Gemini for the follow-up after Groq handles a grading failure", async () => {
    const viva = session();
    const first = { id: "q", prompt: question.text, topic: "Joins" };
    viva.questions.push(first);
    const followUp = "What happens when no row matches?";
    create.mockRejectedValueOnce({ status: 503 }).mockResolvedValueOnce(reply(grade))
      .mockResolvedValueOnce(reply({ ...question, text: followUp }));
    const result = await evaluate(viva, first, "It preserves left rows.", "");
    expect(result.evaluation.verdict).toBe("correct");
    expect(result.next?.prompt).toBe(followUp);
    expect(client.mock.calls.map(([options]) => options.apiKey)).toEqual(["test-primary", "test-backup", "test-primary"]);
    expect(viva.examinerDifficulty).toBe("medium");
  });

  it("shares a five-second deadline between grading and generation without mutating the session", async () => {
    const viva = session();
    const first = { id: "q", prompt: question.text, topic: "Joins" };
    viva.questions.push(first);
    const original = structuredClone(viva);
    create.mockImplementationOnce(() => new Promise((resolve) => {
      setTimeout(() => resolve(reply(grade)), 1200);
    })).mockImplementation(hanging);
    const result = expect(evaluate(viva, first, "An answer", "")).rejects.toMatchObject({ status: 502 });
    await vi.advanceTimersByTimeAsync(5000);
    await result;
    expect(viva).toEqual(original);
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[1][1].signal.aborted).toBe(true);
    expect(client.mock.calls.every(([options]) => options.apiKey === "test-primary")).toBe(true);
    expect(console.info).toHaveBeenCalledWith(expect.stringContaining("operation=grading Gemini=success elapsedMs=1200"));
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining(
      "operation=follow_up Gemini=failed http=none code=ai_timeout elapsedMs=3800 Groq=skipped reason=deadline_exhausted",
    ));
  });

  it("offers a retry when both providers fail and keeps explicit simulation available", async () => {
    const viva = session();
    create.mockRejectedValue({ status: 503 });
    await expect(firstQuestion(viva, "")).rejects.toThrow(/Retry/);
    expect(viva.mode).toBe("ai");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GROQ_API_KEY", "");
    expect(hasAiProvider()).toBe(false);
    await expect(firstQuestion({ ...viva, mode: "simulation" }, "")).resolves.toHaveProperty("prompt");
    expect(create).toHaveBeenCalledTimes(2);
  });
});
