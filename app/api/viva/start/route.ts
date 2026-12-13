import { z } from "zod";
import { handleApi, json } from "@/lib/api";
import { startExam } from "@/lib/viva/bridge";

const schema = z.object({
  config: z.object({
    topic: z.string().max(200),
    subject: z.string().max(200).optional(),
    difficulty: z.enum(["easy", "medium", "hard"]),
    totalQuestions: z.number().int().min(1).max(20),
    timeLimitSeconds: z.number().int().min(60).max(3600),
    mode: z.enum(["exam", "practice"]),
    language: z.string().max(10),
  }).passthrough(),
});

export function POST(request: Request) {
  return handleApi(async () => {
    const { config } = schema.parse(await request.json());
    return json(await startExam(config as Parameters<typeof startExam>[0]), 201);
  });
}
