import { z } from "zod";
import { handleApi, json } from "@/lib/api";
import { answerExam } from "@/lib/viva/bridge";

const schema = z.object({ sessionId: z.uuid(), questionId: z.uuid(), answerText: z.string().trim().min(1).max(4000) });

export function POST(request: Request) {
  return handleApi(async () => {
    const { sessionId, questionId, answerText } = schema.parse(await request.json());
    return json(await answerExam(sessionId, questionId, answerText));
  });
}
