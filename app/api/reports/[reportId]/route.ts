import { handleApi, HttpError, json, workspaceOwner } from "@/lib/api";
import { readWorkspace } from "@/lib/storage/store";

export function GET(_: Request, { params }: { params: Promise<{ reportId: string }> }) {
  return handleApi(async () => {
    const { reportId } = await params;
    const { data } = await readWorkspace(await workspaceOwner());
    const report = data.reports.find(({ id }) => id === reportId);
    if (!report) throw new HttpError(404, "Practice report not found.");
    return json(report);
  });
}
