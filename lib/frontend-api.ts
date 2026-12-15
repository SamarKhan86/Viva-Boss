import type { DashboardData, ProcessedDocument, VivaConfig } from "@/types/frontend";
import { mockExtractTopics } from "@/lib/mock-data";
import { requestJson } from "@/lib/client-api";

const DOC_API = process.env.NEXT_PUBLIC_DOC_API_URL; // Person 2
export const usingMockDocApi = !DOC_API;

export function getDashboardData(signal?: AbortSignal) {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  return requestJson<DashboardData>(`/api/dashboard?timeZone=${encodeURIComponent(timeZone)}`, { signal });
}

export type UploadInput = { file: File } | { text: string; kind: "notes" | "code" | "lab" };

/**
 * Sends material to Person 2's document-processing API (POST {DOC_API}/documents, multipart).
 * XHR rather than fetch because fetch has no upload-progress events.
 */
export function processDocument(
  input: UploadInput,
  onProgress: (pct: number) => void,
): Promise<ProcessedDocument> {
  if (!DOC_API) return mockProcess(input, onProgress);

  const form = new FormData();
  if ("file" in input) form.append("file", input.file);
  else {
    form.append("text", input.text);
    form.append("kind", input.kind);
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${DOC_API}/documents`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) return reject(new Error(`Processing failed (${xhr.status})`));
      try {
        resolve(JSON.parse(xhr.responseText) as ProcessedDocument);
      } catch {
        reject(new Error("Unexpected response from document service"));
      }
    };
    xhr.onerror = () => reject(new Error("Could not reach the document service"));
    xhr.send(form);
  });
}

async function mockProcess(input: UploadInput, onProgress: (pct: number) => void): Promise<ProcessedDocument> {
  for (let p = 10; p <= 100; p += 15) {
    onProgress(Math.min(p, 100));
    await new Promise((r) => setTimeout(r, 120));
  }
  const text = "file" in input ? await input.file.text().catch(() => input.file.name) : input.text;
  return { materialId: `mock-${Date.now()}`, topics: mockExtractTopics(text) };
}

/** Handoff to Person 3's live examination module. */
export const VIVA_CONFIG_KEY = "vivaboss:config";
export function saveVivaConfig(config: VivaConfig) {
  sessionStorage.setItem(VIVA_CONFIG_KEY, JSON.stringify(config));
  // Live exam module (Person 3) reads its own shape from this key.
  const difficulty = { beginner: "easy", intermediate: "medium", adaptive: "medium", advanced: "hard" }[config.difficulty];
  sessionStorage.setItem(
    "viva_boss_config",
    JSON.stringify({
      subject: config.subject,
      topic: config.topic,
      mode: config.assessmentMode === "examination" ? "exam" : "practice",
      difficulty,
      totalQuestions: Math.min(20, Math.max(1, config.questionCount)),
      timeLimitSeconds: config.durationMinutes * 60,
      language: config.language === "hi" ? "hi-IN" : "en-IN",
    }),
  );
}
export function loadVivaConfig(): VivaConfig | null {
  const raw = typeof window === "undefined" ? null : sessionStorage.getItem(VIVA_CONFIG_KEY);
  return raw ? (JSON.parse(raw) as VivaConfig) : null;
}
