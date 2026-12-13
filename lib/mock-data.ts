// MOCK DATA: stands in for Person 4's analytics/session API until it is ready.
// Replace getDashboardData() in lib/api.ts, not the components.
import type { DashboardData } from "@/types/frontend";

export const MOCK_DASHBOARD: DashboardData = {
  overview: {
    averageScore: 74,
    sessionsCompleted: 18,
    minutesPractised: 412,
    streakDays: 5,
    scoreTrend: [
      { label: "W1", score: 58 },
      { label: "W2", score: 63 },
      { label: "W3", score: 61 },
      { label: "W4", score: 70 },
      { label: "W5", score: 76 },
      { label: "W6", score: 81 },
    ],
  },
  recentSessions: [
    { id: "s-101", subject: "Data Structures", topic: "AVL tree rotations", examiner: "strict", assessmentMode: "examination", score: 82, questionCount: 10, durationMinutes: 15, completedAt: "2026-12-12T15:20:00Z" },
    { id: "s-100", subject: "Operating Systems", topic: "Deadlock avoidance (Banker's)", examiner: "technical", assessmentMode: "practice", score: 64, questionCount: 8, durationMinutes: 12, completedAt: "2026-12-11T10:05:00Z" },
    { id: "s-099", subject: "Computer Networks", topic: "TCP congestion control", examiner: "friendly", assessmentMode: "practice", score: 71, questionCount: 6, durationMinutes: 10, completedAt: "2026-12-09T18:40:00Z" },
    { id: "s-098", subject: "DBMS", topic: "Normalization to BCNF", examiner: "adaptive", assessmentMode: "examination", score: 88, questionCount: 12, durationMinutes: 20, completedAt: "2026-12-07T09:15:00Z" },
  ],
  weakTopics: [
    { topic: "Banker's algorithm", subject: "Operating Systems", accuracy: 48, attempts: 4 },
    { topic: "Slow start vs. AIMD", subject: "Computer Networks", accuracy: 55, attempts: 3 },
    { topic: "Red-black insertion", subject: "Data Structures", accuracy: 59, attempts: 5 },
  ],
  revision: [
    { topic: "Banker's algorithm", reason: "Missed safe-state reasoning in 3 of 4 answers", resource: "Re-run the lab with 5 processes, 3 resource types" },
    { topic: "TCP congestion window", reason: "Confused ssthresh with cwnd", resource: "Sketch cwnd over time for a loss event" },
    { topic: "Red-black trees", reason: "Recolouring cases incomplete", resource: "Trace insertions 10, 20, 30, 15, 25" },
  ],
  materials: [
    { id: "m-12", name: "OS_Lab_Manual_Exp6.pdf", kind: "pdf", sizeBytes: 1_480_000, uploadedAt: "2026-12-10T08:00:00Z", topics: ["Banker's algorithm", "Safe state", "Resource allocation graph"] },
    { id: "m-11", name: "avl_tree.cpp", kind: "code", sizeBytes: 6_200, uploadedAt: "2026-12-08T12:30:00Z", topics: ["AVL rotations", "Balance factor"] },
    { id: "m-10", name: "Networks notes (pasted)", kind: "notes", sizeBytes: 3_900, uploadedAt: "2026-12-05T19:10:00Z", topics: ["TCP Reno", "Flow control"] },
  ],
};

/** MOCK: fake topic extraction used when NEXT_PUBLIC_DOC_API_URL is unset. */
export function mockExtractTopics(text: string): string[] {
  const words = text.match(/\b[A-Z][a-zA-Z]{3,}(?:\s+[A-Z][a-zA-Z]{3,})?/g) ?? [];
  const unique = [...new Set(words)].slice(0, 6);
  return unique.length ? unique : ["Core concepts", "Procedure", "Observations", "Viva questions"];
}
