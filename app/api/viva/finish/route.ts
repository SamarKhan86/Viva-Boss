import { z } from "zod";
import { handleApi, json } from "@/lib/api";
import { finishExam } from "@/lib/viva/bridge";

const schema = z.object({ sessionId: z.uuid() }).passthrough();

export function POST(request: Request) {
  return handleApi(async () => {
    const { sessionId } = schema.parse(await request.json());
    return json(await finishExam(sessionId));
  });
}
