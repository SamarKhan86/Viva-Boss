import { notFound } from "next/navigation";
import { ReportView } from "@/components/analytics/report-view";
import { HttpError, workspaceOwner } from "@/lib/api";
import { readWorkspace } from "@/lib/storage/store";

export default async function ReportPage({ params }: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await params;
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
