import { z } from "zod";
import { handleApi, json } from "@/lib/api";
import { answerExam } from "@/lib/viva/bridge";

const schema = z.object({ sessionId: z.uuid(), questionId: z.uuid() });

// A skip is graded as an empty attempt so it counts in the report.
export function POST(request: Request) {
  return handleApi(async () => {
    const { sessionId, questionId } = schema.parse(await request.json());
    return json(await answerExam(sessionId, questionId, "(skipped)"));
  });
}
