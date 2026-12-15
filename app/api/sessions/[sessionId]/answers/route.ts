import { randomUUID } from "node:crypto";
import { z } from "zod";
import { handleApi, HttpError, json, workspaceOwner } from "@/lib/api";
import { makeReport } from "@/lib/analytics/report";
import { evaluate } from "@/lib/exam";
import { progress } from "@/lib/progress";
import { readWorkspace } from "@/lib/storage/store";
import { saveProgress } from "@/lib/viva/preparation";

const submission = z.object({ questionId: z.uuid(), answer: z.string().trim().min(1).max(4000) });

export function POST(request: Request, { params }: { params: Promise<{ sessionId: string }> }) {
  return handleApi(async () => {
    const owner = await workspaceOwner();
    const { sessionId } = await params;
    const { questionId, answer } = submission.parse(await request.json());
    const snapshot = await readWorkspace(owner);
    const session = snapshot.data.sessions.find(({ id }) => id === sessionId);
    if (!session) throw new HttpError(404, "Viva session not found.");
    const last = session.evaluations.at(-1);
    if (last?.questionId === questionId && last.answer === answer) {
      return json(progress(session, snapshot.data.reports.find((report) => report.sessionId === sessionId)?.id));
    }
    const current = session.questions.at(-1);
    if (!current || current.id !== questionId || session.completedAt) {
      throw new HttpError(409, "This question is no longer active.");
    }
    const material = snapshot.data.materials.find(({ id }) => id === session.config.materialId);
    const { evaluation, next } = await evaluate(session, current, answer, material?.text ?? "");
    session.evaluations.push(evaluation);
    let reportId: string | undefined;
    if (next) {
      session.questions.push(next);
    } else {
      session.completedAt = new Date().toISOString();
      reportId = randomUUID();
      snapshot.data.reports.unshift(makeReport(session, reportId));
    }
    if (!await saveProgress(owner, snapshot, session, questionId)) throw new HttpError(409, "The workspace changed. Retry your answer.");
    return json(progress(session, reportId));
  });
}
