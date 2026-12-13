"use client";

import Link from "next/link";
import { ArrowUpRight, History, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { requestJson } from "@/lib/client-api";
import type { FinalReport } from "@/types/viva";

export default function HistoryPage() {
  const [reports, setReports] = useState<FinalReport[]>();
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleted, setDeleted] = useState(false);

  useEffect(() => {
    let active = true;
    requestJson("/api/workspace").then(() => requestJson<{ reports: FinalReport[] }>("/api/reports"))
      .then(({ reports }) => { if (active) setReports(reports); })
      .catch((error: Error) => { if (active) setError(error.message); });
    return () => { active = false; };
  }, []);

  async function clear() {
    if (!window.confirm("Delete all stored sessions, reports and uploaded notes for this browser?")) return;
    setDeleting(true);
    setError("");
    try {
      await requestJson("/api/workspace", { method: "DELETE" });
      setReports([]);
      setDeleted(true);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="history">
      <header className="report-header">
        <div><span className="feature-icon"><History size={23} /></span><h1>Practice history</h1><p>Reports and uploads are linked to this browser.</p></div>
        <Button variant="secondary" disabled={deleting || !reports} onClick={clear}><Trash2 size={17} /> {deleting ? "Deleting…" : "Delete stored data"}</Button>
      </header>
      {error && <p className="error-note" role="alert">{error}</p>}
      {deleted && <p className="feedback-note" role="status">Stored sessions, reports and uploads deleted.</p>}
      {!error && !reports && <p role="status">Loading practice history…</p>}
      {reports?.length === 0 && <div className="panel"><p>No completed vivas yet.</p><Link className={buttonVariants({ variant: "default" })} href="/practice/">Start a viva</Link></div>}
      {reports?.map((report) => (
        <Link className="panel history-card" key={report.id} href={"/report/" + report.id}>
          <div><h2>{report.topic}</h2><p>{report.attempted} answers · {report.mode === "simulation" ? "Simulated" : "AI practice"} · {new Date(report.completedAt).toLocaleDateString("en-IN")}</p></div>
          <strong>{report.overallScore}%</strong><ArrowUpRight size={18} />
        </Link>
      ))}
    </section>
  );
}
