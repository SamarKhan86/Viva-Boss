import type { DashboardData, Revision } from "../../types/frontend";
import type { FinalReport, StudyMaterial } from "../../types/viva";

const dayMs = 86_400_000;
const weekLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function overview(reports: FinalReport[], calendar: Intl.DateTimeFormat, now: Date) {
  // Treat the browser's YYYY-MM-DD as a calendar day, even across daylight saving changes.
  const dayOf = (date: Date) => Date.parse(calendar.format(date)) / dayMs;
  const today = dayOf(now);
  const monday = today - (new Date(today * dayMs).getUTCDay() + 6) % 7;
  const firstWeek = monday - 5 * 7;
  const weeks = Array.from({ length: 6 }, () => ({ sum: 0, count: 0 }));
  const days = new Set<number>();
  let score = 0;
  let seconds = 0;
  for (const report of reports) {
    const day = dayOf(new Date(report.completedAt));
    days.add(day);
    score += report.overallScore;
    seconds += report.durationSeconds;
    const week = weeks[Math.floor((day - firstWeek) / 7)];
    if (week) {
      week.sum += report.overallScore;
      week.count++;
    }
  }
  // Yesterday's streak stays active until the end of today.
  const lastDay = days.has(today) ? today : today - 1;
  let streakDays = 0;
  while (days.has(lastDay - streakDays)) streakDays++;
  return {
    averageScore: reports.length ? Math.round(score / reports.length) : 0,
    sessionsCompleted: reports.length,
    minutesPractised: Math.round(seconds / 60),
    streakDays,
    scoreTrend: weeks.map(({ sum, count }, i) => ({
      label: weekLabel.format((firstWeek + i * 7) * dayMs),
      score: count ? Math.round(sum / count) : null,
    })),
  };
}

function revisionTopics(reports: FinalReport[]) {
  const topics = new Map<string, {
    topic: string;
    vivaTopic: string;
    attempts: number;
    total: number;
    revision?: Revision;
  }>();
  for (const report of reports) {
    for (const { question, evaluation } of report.reviews) {
      // Generic concepts like "Worked example" belong to their own viva topic.
      const key = JSON.stringify([report.topic, question.topic]).toLowerCase();
      let stat = topics.get(key);
      if (!stat) {
        stat = { topic: question.topic, vivaTopic: report.topic, attempts: 0, total: 0 };
        topics.set(key, stat);
      }
      const scores = Object.values(evaluation.scores);
      stat.total += scores.reduce((sum, value) => sum + value, 0) / scores.length;
      stat.attempts++;
      if (evaluation.verdict !== "correct" && !stat.revision) {
        stat.revision = {
          topic: question.topic,
          reason: evaluation.revision || evaluation.feedback,
          reportId: report.id,
        };
      }
    }
  }
  const weakest = [...topics.values()]
    .filter((stat) => stat.revision)
    .sort((a, b) => a.total / a.attempts - b.total / b.attempts)
    .slice(0, 3);
  return {
    weakTopics: weakest.map(({ topic, vivaTopic, total, attempts }) => ({
      topic, vivaTopic, attempts, score: Math.round(total / attempts),
    })),
    revision: weakest.flatMap((stat) => stat.revision ?? []),
  };
}

export function buildDashboard(
  data: { reports: FinalReport[]; materials: StudyMaterial[] },
  calendar: Intl.DateTimeFormat,
  now: Date,
): DashboardData {
  const reports = data.reports
    .filter((report) => report.attempted > 0)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  return {
    overview: overview(reports, calendar, now),
    ...revisionTopics(reports),
    recentSessions: reports.slice(0, 4).map(({ id, topic, mode, overallScore, attempted, completedAt }) => ({
      id, topic, mode, overallScore, attempted, completedAt,
    })),
    materials: data.materials.map(({ id, name, uploadedAt }) => ({ id, name, uploadedAt }))
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)),
  };
}
