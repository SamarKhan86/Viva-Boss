import { Fault } from "../viva/error";

const TURN_MS = 5000;
export type ExaminerOperation = "first_question" | "follow_up" | "grading" | "prepare_questions";

interface Provider {
  key: string;
  baseURL: string;
  model: string;
  effort: "minimal" | "low";
}

export function hasAiProvider() {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function turnDeadline() {
  return Date.now() + TURN_MS;
}

// Never print raw SDK errors. They can contain request data and model output.
function failureDetails(error: unknown, timedOut: boolean) {
  if (timedOut) return { http: undefined, code: "ai_timeout" };
  if (error instanceof Fault) return { http: undefined, code: error.message };
  const failure = error as {
    status?: unknown;
    code?: unknown;
    error?: { status?: unknown };
    cause?: { code?: unknown };
  } | null;
  const status = failure?.status;
  const http = typeof status === "number" && status >= 400 && status < 600 ? status : undefined;
  const code = [failure?.code, failure?.error?.status, failure?.cause?.code].find(
    (value) => typeof value === "string" && /^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(value),
  );
  return { http, code: code ?? (http ? "http_error" : "request_error") };
}

export async function withFallback<T>(
  operation: ExaminerOperation,
  deadline: number,
  request: (provider: Provider, signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const prefix = `[examiner] id=${crypto.randomUUID().slice(0, 8)} operation=${operation}`;
  const gemini = process.env.GEMINI_API_KEY?.trim();
  const remaining = deadline - Date.now();
  if (!gemini || remaining <= 0) {
    const code = !gemini ? "ai_unconfigured" : "ai_timeout";
    console.warn(`${prefix} Gemini=skipped Groq=skipped code=${code} elapsedMs=0`);
    throw new Fault(!gemini ? 503 : 504, code);
  }

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Fault(504, "ai_timeout"));
    }, remaining);
  });

  async function attempt(name: "Gemini" | "Groq", provider: Provider): Promise<T> {
    const started = Date.now();
    try {
      const result = await Promise.race([request(provider, controller.signal), timeout]);
      const backup = name === "Gemini" ? " Groq=not_needed" : "";
      console.info(`${prefix} ${name}=success elapsedMs=${Date.now() - started}${backup}`);
      return result;
    } catch (error) {
      const elapsed = Date.now() - started;
      const { http, code } = failureDetails(error, controller.signal.aborted);
      const message = `${prefix} ${name}=failed http=${http ?? "none"} code=${code} elapsedMs=${elapsed}`;
      if (name === "Groq") {
        console.warn(message);
        throw error;
      }

      // A local timeout or a rejected model response must never spend Groq quota.
      const groq = process.env.GROQ_API_KEY?.trim();
      let skipReason: string | undefined;
      if (operation === "prepare_questions") skipReason = "background_only";
      else if (controller.signal.aborted || Date.now() >= deadline) skipReason = "deadline_exhausted";
      else if (!http) skipReason = "no_http_error";
      else if (!groq) skipReason = "missing_key";
      if (skipReason || !groq) {
        console.warn(`${message} Groq=skipped reason=${skipReason}`);
        throw error;
      }

      console.warn(`${message} Groq=calling`);
      return attempt("Groq", {
        key: groq,
        baseURL: "https://api.groq.com/openai/v1",
        model: "openai/gpt-oss-20b",
        effort: "low",
      });
    }
  }

  try {
    return await attempt("Gemini", {
      key: gemini,
      baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      effort: "minimal",
    });
  } finally {
    clearTimeout(timer);
  }
}
