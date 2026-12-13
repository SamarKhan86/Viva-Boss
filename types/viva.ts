import { z } from "zod";
export const levels = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof levels)[number];
export const config = z.strictObject({
  subject: z.string().trim().min(1).max(100),
  topic: z.string().trim().min(1).max(150),
  difficulty: z.enum(levels).default("medium"),
  personality: z
    .enum(["friendly", "strict", "technical", "adaptive"])
    .default("adaptive"),
  mode: z.enum(["practice", "examination"]).default("practice"),
  questionCount: z.int().min(1).max(30).default(5),
  durationSeconds: z.int().min(30).max(7200).default(600),
  materialId: z.uuid().optional(),
  misconceptions: z.array(z.string().trim().min(1).max(150)).max(8).default([]),
  demo: z.boolean().default(false),
});
export type VivaConfig = z.input<typeof config>;
export type Settings = z.output<typeof config>;
export type Source = {
  page: number;
  section: string;
  chunk: number;
  text: string;
};
export type Question = {
  questionId: string;
  text: string;
  concept: string;
  difficulty: Difficulty;
  source?: Omit<Source, "text"> & { materialId: string };
};
export type Evaluation = {
  rubric: {
    accuracy: number;
    understanding: number;
    completeness: number;
    clarity: number;
  };
  correctConcepts: string[];
  missingConcepts: string[];
  misconceptions: string[];
  topicTags: string[];
  modelAnswer: string;
  feedback: string;
  overallScore: number;
  recommendedDifficulty: Difficulty;
};
export type Turn = {
  question: Question;
  answer: string | null;
  evaluation: Evaluation | null;
};
export type State = {
  sessionId: string;
  settings: Settings;
  expiresAt: number;
  turns: Turn[];
  current: Question | null;
  plan: string[];
  difficulty: Difficulty;
  ended?: "count" | "timeout" | "manual";
};
