// Shared contract between modules. Coordinate changes with Person 4.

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

export interface VivaSession {
  id: string;
  subject: string;
  topic: string;
  examiner: Examiner;
  assessmentMode: AssessmentMode;
  score: number; // 0–100
  questionCount: number;
  durationMinutes: number;
  completedAt: string; // ISO date
}

export interface TopicStat {
  topic: string;
  subject: string;
  accuracy: number; // 0–100
  attempts: number;
}

export interface PerformanceOverview {
  averageScore: number;
  sessionsCompleted: number;
  minutesPractised: number;
  streakDays: number;
  scoreTrend: { label: string; score: number }[];
}

export interface Revision {
  topic: string;
  reason: string;
  resource: string;
}

export interface StudyMaterial {
  id: string;
  name: string;
  kind: "pdf" | "txt" | "code" | "notes" | "lab";
  sizeBytes: number;
  uploadedAt: string;
  topics: string[];
}

export interface DashboardData {
  overview: PerformanceOverview;
  recentSessions: VivaSession[];
  weakTopics: TopicStat[];
  revision: Revision[];
  materials: StudyMaterial[];
}

/** Response shape expected from Person 2's document-processing API. */
export interface ProcessedDocument {
  materialId: string;
  topics: string[];
}
