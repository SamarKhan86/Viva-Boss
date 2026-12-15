import { randomUUID } from "node:crypto";
import { z } from "zod";
import { handleApi, HttpError, json, workspaceOwner } from "@/lib/api";
import { firstQuestion } from "@/lib/exam";
import { hasAiProvider } from "@/lib/ai/providers";
import { scheduleQuestions } from "@/lib/viva/preparation";
import { readWorkspace, saveWorkspace } from "@/lib/storage/store";
import { progress } from "@/lib/progress";
import type { VivaSession } from "@/types/viva";

const configSchema = z.object({
  topic: z.string().trim().min(2).max(120),
  difficulty: z.enum(["foundation", "intermediate", "advanced"]),
  questionCount: z.number().int().min(2).max(4),
  materialId: z.uuid().optional(),
  practiceOnly: z.boolean().optional(),
});

export function POST(request: Request) {
  return handleApi(async () => {
    const owner = await workspaceOwner();
    const config = configSchema.parse(await request.json());
    const snapshot = await readWorkspace(owner);
    const material = snapshot.data.materials.find(({ id }) => id === config.materialId);
    if (config.materialId && !material) throw new HttpError(404, "Study material not found.");
    if (snapshot.data.sessions.length >= 50) throw new HttpError(409, "Delete history before starting more than 50 sessions.");
    const session: VivaSession = {
      id: randomUUID(),
      config,
      mode: hasAiProvider() && !config.practiceOnly ? "ai" : "simulation",
      startedAt: new Date().toISOString(),
      questions: [],
      evaluations: [],
    };
    session.questions.push(await firstQuestion(session, material?.text ?? ""));
    session.startedAt = new Date().toISOString();
    snapshot.data.sessions.push(session);
    if (!await saveWorkspace(owner, snapshot)) throw new HttpError(409, "The workspace changed. Try starting again.");
    scheduleQuestions(owner, session, material?.text ?? "");
    return json(progress(session), 201);
  });
}
