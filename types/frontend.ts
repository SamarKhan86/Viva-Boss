import type { FinalReport, StudyMaterial } from "./viva";

export type Difficulty = "beginner" | "intermediate" | "advanced" | "adaptive";
export type Examiner = "friendly" | "strict" | "technical" | "adaptive";
export type InputMode = "voice" | "text";
export type AssessmentMode = "practice" | "examination";

export interface VivaConfig {
  subject: string;
  topic: string;
  difficulty: Difficulty;
  questionCount: number;
  durationMinutes: number;
  examiner: Examiner;
  inputMode: InputMode;
  language: string;
  assessmentMode: AssessmentMode;
  materialId?: string;
}

export interface TopicStat {
  topic: string;
  vivaTopic: string;
  score: number;
  attempts: number;
}

export interface PerformanceOverview {
  averageScore: number;
  sessionsCompleted: number;
  minutesPractised: number;
  streakDays: number;
  scoreTrend: { label: string; score: number | null }[];
}

export interface Revision {
  topic: string;
  reason: string;
  reportId: string;
}

export interface DashboardData {
  overview: PerformanceOverview;
  recentSessions: Pick<FinalReport, "id" | "topic" | "mode" | "overallScore" | "attempted" | "completedAt">[];
  weakTopics: TopicStat[];
  revision: Revision[];
  materials: Pick<StudyMaterial, "id" | "name" | "uploadedAt">[];
}

/** Response shape expected from Person 2's document-processing API. */
export interface ProcessedDocument {
  materialId: string;
  topics: string[];
}
