"use client";

import Link from "next/link";
import { ArrowUpRight, ChevronDown, Clock3, Printer, RotateCcw } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button, buttonVariants } from "@/components/ui/button";
import { dimensionLabels } from "@/lib/analytics/report";
import { dimensions, type FinalReport } from "@/types/viva";

const verdictLabels = { correct: "Correct", partial: "Partially correct", incorrect: "Incorrect" };

export function ReportView({ report }: { report: FinalReport }) {
  const reduceMotion = useReducedMotion();
  const minutes = Math.floor(report.durationSeconds / 60);
  const seconds = report.durationSeconds % 60;

  return (
    <article className="report">
      <header className="report-header">
        <div>
          <p className="eyebrow">{report.mode === "simulation" ? "Simulated practice assessment" : "AI practice assessment"}</p>
          <h1>Your viva report</h1>
          <p>{report.topic} · {report.attempted} answered · {minutes}m {seconds}s</p>
        </div>
        <Button variant="secondary" className="no-print" onClick={() => window.print()}><Printer size={17} /> Print or save PDF</Button>
      </header>
      <div className="report-summary">
        <section className="panel score-panel" aria-label={"Practice score " + report.overallScore + " percent"}>
          <div className="score-ring" aria-hidden="true">
            <svg viewBox="0 0 120 120">
              <circle className="ring-track" cx="60" cy="60" r="51" />
              <motion.circle className="ring-fill" cx="60" cy="60" r="51" initial={{ pathLength: reduceMotion ? report.overallScore / 100 : 0 }} animate={{ pathLength: report.overallScore / 100 }} transition={{ duration: reduceMotion ? 0 : 0.8 }} />
            </svg>
            <strong>{report.overallScore}<small>%</small></strong>
          </div>
          <h2>Overall practice score</h2>
          <p className="hint">For revision only. Official grades are issued by your institution.</p>
        </section>
        <section className="panel criteria">
          <h2>Scoring breakdown</h2>
          {dimensions.map((key) => (
            <div key={key} className="criterion">
              <div><span>{dimensionLabels[key]}</span><strong>{report.dimensions[key]}%</strong></div>
              <progress aria-label={dimensionLabels[key]} max={100} value={report.dimensions[key]} />
            </div>
          ))}
        </section>
      </div>
      <div className="metrics">
        {Object.entries(verdictLabels).map(([key, label]) => (
          <div key={key} className="panel metric"><span className={"verdict verdict-" + key}>{label}</span><strong>{report.verdicts[key as keyof typeof verdictLabels]}</strong></div>
        ))}
      </div>
      <div className="report-summary">
        <section className="panel">
          <h2>Performance by topic</h2>
          <div className="topic-chart" style={{ height: Math.max(132, report.topics.length * 45) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.topics} layout="vertical" margin={{ right: 8 }}>
                <XAxis type="number" domain={[0, 100]} tick={{ fill: "var(--muted)", fontSize: 11 }} />
                <YAxis type="category" dataKey="topic" width={120} tick={{ fill: "var(--text)", fontSize: 11 }} />
                <Tooltip formatter={(value) => [value + "%", "Practice score"]} contentStyle={{ background: "var(--panel)", borderColor: "var(--border)", color: "var(--text)" }} />
                <Bar dataKey="score" fill="var(--accent)" radius={[0, 5, 5, 0]} barSize={15} isAnimationActive={!reduceMotion} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="topic-values">{report.topics.map((topic) => <li key={topic.topic}><span>{topic.topic}</span><strong>{topic.score}%</strong></li>)}</ul>
        </section>
        <section className="panel revision">
          <h2>What to revise</h2>
          {report.strengths.length > 0 && <p><strong>Strengths</strong> {report.strengths.join(", ")}</p>}
          {report.weaknesses.length > 0 && <p><strong>Revisit</strong> {report.weaknesses.join(", ")}</p>}
          {report.recommendations.length > 0 ? (
            <ul>{report.recommendations.map((recommendation) => <li key={recommendation}>{recommendation}</li>)}</ul>
          ) : <p>Try another viva to practise applying these concepts to a different example.</p>}
          <Link className={buttonVariants({ variant: "secondary", className: "no-print" })} href={"/?topic=" + encodeURIComponent(report.weaknesses[0] ?? report.topic)}><RotateCcw size={16} /> Practise again</Link>
        </section>
      </div>
      <section className="panel reviews">
        <h2>Question review</h2>
        {report.reviews.map(({ question, evaluation }, index) => (
          <details key={question.id}>
            <summary>
              <span className="question-number">{index + 1}</span>
              <strong>{question.prompt}</strong>
              <span className={"verdict verdict-" + evaluation.verdict}>{verdictLabels[evaluation.verdict]}</span>
              <ChevronDown size={17} />
            </summary>
            <div className="review-details">
              <div><h3>Your answer</h3><p>{evaluation.answer}</p></div>
              <div><h3>Feedback</h3><p>{evaluation.feedback}</p></div>
              <div><h3>Model answer</h3><p>{evaluation.modelAnswer}</p></div>
            </div>
          </details>
        ))}
      </section>
      <footer className="report-footer no-print">
        <span><Clock3 size={15} /> Completed {new Date(report.completedAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</span>
        <Link href="/history">View history <ArrowUpRight size={15} /></Link>
      </footer>
    </article>
  );
}
