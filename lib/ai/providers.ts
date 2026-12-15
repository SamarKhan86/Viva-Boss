import { Fault } from "../viva/error";

const TURN_MS = 5000;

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

export async function withFallback<T>(
  deadline: number,
  request: (provider: Provider, signal: AbortSignal) => Promise<T>,
  allowGroq = true,
): Promise<T> {
  const gemini = process.env.GEMINI_API_KEY?.trim();
  if (!gemini) throw new Fault(503, "ai_unconfigured");
  const remaining = deadline - Date.now();
  if (remaining <= 0) throw new Fault(504, "ai_timeout");

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Fault(504, "ai_timeout"));
    }, remaining);
  });

  try {
    const primary = request({
      key: gemini,
      baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      effort: "minimal",
    }, controller.signal);
    return await Promise.race([primary, timeout]);
  } catch (error) {
    const status = (error as { status?: number })?.status;
    const groq = process.env.GROQ_API_KEY?.trim();
    // Only a returned HTTP error can spend Groq quota. Local timeouts end the turn.
    if (!allowGroq || controller.signal.aborted || Date.now() >= deadline || !groq ||
        typeof status !== "number" || status < 400 || status >= 600) throw error;

    console.warn("[examiner] Gemini HTTP", status, "trying Groq");
    const fallback = request({
      key: groq,
      baseURL: "https://api.groq.com/openai/v1",
      model: "openai/gpt-oss-20b",
      effort: "low",
    }, controller.signal);
    return await Promise.race([fallback, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
