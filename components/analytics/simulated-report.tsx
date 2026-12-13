"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { FileQuestion } from "lucide-react";
import { ReportView } from "@/components/analytics/report-view";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { simReportKey } from "@/lib/voice/simReport";
import type { FinalReport } from "@/types/viva";

/** Report for a simulated voice exam, read from this browser's sessionStorage. */
export function SimulatedReport({ id }: { id: string }) {
  const raw = useSyncExternalStore(
    () => () => {},
    () => sessionStorage.getItem(simReportKey(id)),
    () => undefined,
  );
  if (raw === undefined) return null;
  if (!raw)
    return (
      <EmptyState
        icon={FileQuestion}
        title="This practice report isn't available"
        description="Simulated exam reports are kept only in the browser tab that ran the exam. Start a new viva to get a fresh report."
        action={<Link href="/setup/" className={buttonVariants()}>Start a new viva</Link>}
      />
    );
  return <ReportView report={JSON.parse(raw) as FinalReport} />;
}
