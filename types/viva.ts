export const dimensions = ["technicalAccuracy", "conceptualUnderstanding", "completeness", "clarity"] as const;
export type Dimension = (typeof dimensions)[number];
export type AssessmentMode = "ai" | "simulation";
export type Verdict = "correct" | "partial" | "incorrect";

export interface VivaConfig {
  topic: string;
  difficulty: "foundation" | "intermediate" | "advanced";
  questionCount: number;
  materialId?: string;
  practiceOnly?: boolean;
}

export interface Question {
  id: string;
  topic: string;
  prompt: string;
  sourceChunk?: number;
  difficulty?: "easy" | "medium" | "hard";
}

export interface AnswerEvaluation {
  questionId: string;
  answer: string;
  verdict: Verdict;
  scores: Record<Dimension, number>;
  feedback: string;
  modelAnswer: string;
  revision: string;
  examiner?: { correctConcepts: string[]; missingConcepts: string[]; misconceptions: string[] };
}

export interface StudyMaterial {
  id: string;
  name: string;
  text: string;
  uploadedAt: string;
}

export interface VivaSession {
  id: string;
  config: VivaConfig;
  mode: AssessmentMode;
  startedAt: string;
  completedAt?: string;
  examinerPlan?: string[];
  examinerDifficulty?: "easy" | "medium" | "hard";
  // Server-only candidates. Only delivered questions belong in questions and reports.
  upcoming?: Question[];
  questions: Question[];
  evaluations: AnswerEvaluation[];
}

export interface FinalReport {
  id: string;
  sessionId: string;
  topic: string;
  mode: AssessmentMode;
  completedAt: string;
  durationSeconds: number;
  overallScore: number;
  attempted: number;
  verdicts: Record<Verdict, number>;
  dimensions: Record<Dimension, number>;
  topics: { topic: string; score: number; attempted: number }[];
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  reviews: { question: Question; evaluation: AnswerEvaluation }[];
}

export interface SessionProgress {
  sessionId: string;
  mode: AssessmentMode;
  question: Question | null;
  answered: number;
  questionCount: number;
  feedback?: string;
  reportId?: string;
}
