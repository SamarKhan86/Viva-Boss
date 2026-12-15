"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, Clock, Flame, History, Plus, Target, TrendingUp } from "lucide-react";
import type { DashboardData } from "@/types/frontend";
import { useDashboard } from "@/hooks/useDashboard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import { Spotlight } from "@/components/ui/spotlight";
import CountUp from "@/components/react-bits/CountUp";

const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } };
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function DashboardView() {
  const { data, error, retry } = useDashboard();
  if (error) return (
    <div role="alert">
      <EmptyState icon={History} title="Couldn’t load your dashboard" description={error}
        action={<Button onClick={retry}>Try again</Button>} />
    </div>
  );
  if (!data) return <DashboardSkeleton />;
  const { overview: o } = data;
  const weakest = data.weakTopics[0];

  const stats = [
    { label: "Average score", value: o.averageScore, suffix: "%", icon: Target },
    { label: "Vivas completed", value: o.sessionsCompleted, icon: History },
    { label: "Minutes practised", value: o.minutesPractised, icon: Clock },
    { label: "Day streak", value: o.streakDays, icon: Flame },
  ];

  return (
    <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.05 } } }} className="grid gap-4 lg:grid-cols-3">
      <motion.div variants={item} className="lg:col-span-3">
        <Card className="overflow-hidden bg-primary text-primary-foreground">
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 wrap-anywhere">
              <p className="font-heading font-semibold tracking-[-0.055em] text-3xl">
                {o.sessionsCompleted ? "Ready for another round?" : "Ready for your first viva?"}
              </p>
              <p className="text-primary-foreground/80">
                {weakest ? `Focus on ${weakest.topic} in ${weakest.vivaTopic} next.`
                  : o.sessionsCompleted ? "Try a harder topic to build on your progress."
                  : "Complete a viva to see your scores and revision tips."}
              </p>
            </div>
            <Link href="/setup/" className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "h-10 px-4")}>
              <Plus /> Start new viva
            </Link>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={item} className="grid grid-cols-2 gap-4 lg:col-span-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Spotlight key={s.label} className="p-4">
            <s.icon className="size-4 text-muted-foreground" aria-hidden />
            <p className="mt-2 text-3xl font-semibold tabular-nums">
              {s.suffix && !o.sessionsCompleted ? "—" : <CountUp to={s.value} suffix={s.suffix} duration={1.4} />}
            </p>
            <p className="text-sm text-muted-foreground">{s.label}</p>
          </Spotlight>
        ))}
      </motion.div>

      <motion.div variants={item} className="lg:col-span-2">
        <Card className="h-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><TrendingUp className="size-4" /> Performance trend</CardTitle>
            <CardDescription>Average score by week starting Monday</CardDescription>
          </CardHeader>
          <CardContent>
            <TrendBars points={o.scoreTrend} />
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={item}>
        <Card className="h-full">
          <CardHeader>
            <CardTitle>Weak topics</CardTitle>
            <CardDescription>Lowest average scores on topics you missed</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!weakest && <p className="text-sm text-muted-foreground">
              {o.sessionsCompleted ? "No missed topics so far." : "Your first report will show which topics need practice."}
            </p>}
            {data.weakTopics.map((t) => (
              <div key={JSON.stringify([t.vivaTopic, t.topic])} className="wrap-anywhere">
                <div className="flex justify-between gap-2 text-sm">
                  <span>{t.topic}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{t.score}%</span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-muted" role="meter" aria-valuenow={t.score} aria-valuemin={0} aria-valuemax={100} aria-label={`${t.topic} score`}>
                  <motion.div className="h-full rounded-full bg-chart-4" initial={{ width: 0 }} animate={{ width: `${t.score}%` }} transition={{ duration: 0.8 }} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{t.vivaTopic} · {t.attempts} {t.attempts === 1 ? "attempt" : "attempts"}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={item} className="lg:col-span-2" id="history">
        <Card className="h-full">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent sessions</CardTitle>
            <Link href="/history/" className={buttonVariants({ variant: "ghost" })}>History <ArrowRight /></Link>
          </CardHeader>
          <CardContent>
            {data.recentSessions.length === 0 ? (
              <EmptyState icon={History} title="No vivas yet" description="Your first session will show up here." />
            ) : (
              <ul className="divide-y">
                {data.recentSessions.map((s) => (
                  <li key={s.id}>
                    <Link href={`/report/${s.id}`} className="group flex items-center gap-3 rounded-lg py-3 hover:bg-muted/50">
                      <ScoreRing score={s.overallScore} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium group-hover:underline">{s.topic}</p>
                        <p className="text-sm text-muted-foreground">
                          {s.attempted} {s.attempted === 1 ? "question" : "questions"} · {fmtDate(s.completedAt)}
                        </p>
                      </div>
                      <Badge variant="outline">{s.mode === "ai" ? "AI" : "Simulated"}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={item}>
        <Card className="h-full">
          <CardHeader>
            <CardTitle>Recommended revision</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!data.revision.length && <p className="text-sm text-muted-foreground">
              {o.sessionsCompleted ? "You’re caught up on revision." : "Suggestions will appear here after your first viva."}
            </p>}
            {data.revision.map((r) => (
              <div key={r.reportId + r.topic} className="wrap-anywhere rounded-lg border p-3">
                <p className="font-medium">{r.topic}</p>
                <p className="text-sm text-muted-foreground">{r.reason}</p>
                <Link href={`/report/${r.reportId}`} className="mt-2 inline-block text-sm font-medium hover:underline">View report →</Link>
              </div>
            ))}
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={item} className="lg:col-span-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Saved study materials</CardTitle>
              <CardDescription>Recent uploads from practice sessions</CardDescription>
            </div>
            <Link href="/materials/" className={buttonVariants({ variant: "ghost" })}>
              View all <ArrowRight />
            </Link>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            {!data.materials.length && <p className="text-sm text-muted-foreground sm:col-span-3">
              Upload notes during <Link className="underline" href="/practice/">practice</Link> to see them here.
            </p>}
            {data.materials.slice(0, 3).map((m) => (
              <div key={m.id} className="min-w-0 rounded-lg border p-3">
                <p className="flex items-center gap-2 font-medium"><BookOpen className="size-4 shrink-0 text-primary" aria-hidden /> <span className="truncate">{m.name}</span></p>
                <p className="mt-2 text-xs text-muted-foreground">{fmtDate(m.uploadedAt)}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}

function TrendBars({ points }: { points: DashboardData["overview"]["scoreTrend"] }) {
  if (points.every((p) => p.score === null)) {
    return <EmptyState icon={TrendingUp} title="No scores in the last six weeks" description="Complete a viva to add a score for this week." />;
  }
  return (
    <div className="flex h-48 items-end gap-1 sm:gap-3" role="img" aria-label={`Scores: ${points.map((p) => `${p.label} ${p.score === null ? "no sessions" : p.score + "%"}`).join(", ")}`}>
      {points.map((p, i) => (
        <div key={p.label} className="flex min-w-0 flex-1 flex-col items-center gap-2">
          <span className="text-xs tabular-nums text-muted-foreground">{p.score === null ? "—" : p.score + "%"}</span>
          <motion.div
            className={cn("w-full rounded-t-md", i === points.length - 1 ? "bg-primary" : "bg-primary/30")}
            initial={{ height: 0 }}
            animate={{ height: `${(p.score ?? 0) * 1.4}px` }}
            transition={{ duration: 0.6, delay: i * 0.05 }}
          />
          <span className="text-center text-[10px] text-muted-foreground sm:text-xs">{p.label}</span>
        </div>
      ))}
    </div>
  );
}

function ScoreRing({ score }: { score: number }) {
  const c = 2 * Math.PI * 16;
  const color = score >= 75 ? "stroke-chart-3" : score >= 60 ? "stroke-chart-2" : "stroke-chart-4";
  return (
    <svg viewBox="0 0 40 40" className="size-11 shrink-0 -rotate-90" role="img" aria-label={`Score ${score}%`}>
      <circle cx="20" cy="20" r="16" className="fill-none stroke-muted" strokeWidth="4" />
      <circle cx="20" cy="20" r="16" className={cn("fill-none", color)} strokeWidth="4" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      <text x="20" y="20" className="rotate-90 fill-foreground text-[10px] font-semibold" style={{ transformOrigin: "center" }} textAnchor="middle" dominantBaseline="central">{score}</text>
    </svg>
  );
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-3" aria-busy="true" aria-label="Loading dashboard">
      <Skeleton className="h-28 lg:col-span-3" />
      {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
      <Skeleton className="h-72 lg:col-span-2" />
      <Skeleton className="h-72" />
    </div>
  );
}
