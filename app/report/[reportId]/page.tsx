import { notFound } from "next/navigation";
import { ReportView } from "@/components/analytics/report-view";
import { HttpError, workspaceOwner } from "@/lib/api";
import { readWorkspace } from "@/lib/storage/store";
import { SimulatedReport } from "@/components/analytics/simulated-report";
import { SIM_PREFIX } from "@/lib/voice/simReport";

export default async function ReportPage({ params }: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await params;
  if (reportId.startsWith(SIM_PREFIX)) return <SimulatedReport id={reportId} />;
  let owner: string;
  try {
    owner = await workspaceOwner();
  } catch (error) {
    if (error instanceof HttpError && error.status === 401) notFound();
    throw error;
  }
  const { data } = await readWorkspace(owner);
  const report = data.reports.find(({ id }) => id === reportId);
  if (!report) notFound();
  return <ReportView report={report} />;
}
