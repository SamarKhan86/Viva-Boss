"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, Clock, Flame, History, Plus, Target, TrendingUp } from "lucide-react";
import type { DashboardData } from "@/types/frontend";
import { getDashboardData } from "@/lib/frontend-api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import { Spotlight } from "@/components/ui/spotlight";
import CountUp from "@/components/react-bits/CountUp";

const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } };
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function DashboardView() {
  const [data, setData] = useState<DashboardData | null>(null);
  useEffect(() => {
    getDashboardData().then(setData);
  }, []);

  if (!data) return <DashboardSkeleton />;
  const { overview: o } = data;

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
            <div>
              <p className="font-heading font-semibold tracking-[-0.055em] text-3xl">Ready for another round?</p>
              <p className="text-primary-foreground/80">Your weakest topic right now is {data.weakTopics[0]?.topic ?? "—"}.</p>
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
              <CountUp to={s.value} suffix={s.suffix} duration={1.4} />
            </p>
            <p className="text-sm text-muted-foreground">{s.label}</p>
          </Spotlight>
        ))}
      </motion.div>

      <motion.div variants={item} className="lg:col-span-2">
        <Card className="h-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><TrendingUp className="size-4" /> Performance trend</CardTitle>
            <CardDescription>Average score per week</CardDescription>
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
            <CardDescription>Lowest accuracy across sessions</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.weakTopics.map((t) => (
              <div key={t.topic}>
                <div className="flex justify-between text-sm">
                  <span>{t.topic}</span>
                  <span className="tabular-nums text-muted-foreground">{t.accuracy}%</span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-muted" role="meter" aria-valuenow={t.accuracy} aria-valuemin={0} aria-valuemax={100} aria-label={`${t.topic} accuracy`}>
                  <motion.div className="h-full rounded-full bg-chart-4" initial={{ width: 0 }} animate={{ width: `${t.accuracy}%` }} transition={{ duration: 0.8 }} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{t.subject} · {t.attempts} attempts</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={item} className="lg:col-span-2" id="history">
        <Card className="h-full">
          <CardHeader>
            <CardTitle>Recent sessions</CardTitle>
            <CardDescription>Your examination history</CardDescription>
          </CardHeader>
          <CardContent>
            {data.recentSessions.length === 0 ? (
              <EmptyState icon={History} title="No vivas yet" description="Your first session will show up here." />
            ) : (
              <ul className="divide-y">
                {data.recentSessions.map((s) => (
                  <li key={s.id} className="flex items-center gap-4 py-3">
                    <ScoreRing score={s.score} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{s.topic}</p>
                      <p className="text-sm text-muted-foreground">
                        {s.subject} · {s.questionCount} questions · {fmtDate(s.completedAt)}
                      </p>
                    </div>
                    <Badge variant="secondary" className="hidden capitalize sm:inline-flex">{s.examiner}</Badge>
                    <Badge variant="outline" className="capitalize">{s.assessmentMode}</Badge>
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
            {data.revision.map((r) => (
              <div key={r.topic} className="rounded-lg border p-3">
                <p className="font-medium">{r.topic}</p>
                <p className="text-sm text-muted-foreground">{r.reason}</p>
                <p className="mt-2 text-sm">→ {r.resource}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={item} className="lg:col-span-3">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Saved study materials</CardTitle>
              <CardDescription>Reuse any of these when you set up a viva</CardDescription>
            </div>
            <Link href="/materials/" className={buttonVariants({ variant: "ghost" })}>
              Manage <ArrowRight />
            </Link>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            {data.materials.map((m) => (
              <div key={m.id} className="rounded-lg border p-3 transition-colors hover:bg-muted/50">
                <p className="flex items-center gap-2 truncate font-medium"><BookOpen className="size-4 shrink-0 text-primary" aria-hidden /> {m.name}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {m.topics.slice(0, 3).map((t) => <Badge key={t} variant="outline">{t}</Badge>)}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}

function TrendBars({ points }: { points: { label: string; score: number }[] }) {
  return (
    <div className="flex h-48 items-end gap-3" role="img" aria-label={`Scores: ${points.map((p) => `${p.label} ${p.score}%`).join(", ")}`}>
      {points.map((p, i) => (
        <div key={p.label} className="flex flex-1 flex-col items-center gap-2">
          <span className="text-xs tabular-nums text-muted-foreground">{p.score}</span>
          <motion.div
            className={cn("w-full rounded-t-md", i === points.length - 1 ? "bg-primary" : "bg-primary/30")}
            initial={{ height: 0 }}
            animate={{ height: `${p.score * 1.4}px` }}
            transition={{ duration: 0.6, delay: i * 0.05 }}
          />
          <span className="text-xs text-muted-foreground">{p.label}</span>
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
