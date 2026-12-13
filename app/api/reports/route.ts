import { handleApi, json, workspaceOwner } from "@/lib/api";
import { readWorkspace } from "@/lib/storage/store";

export function GET() {
  return handleApi(async () => {
    const { data } = await readWorkspace(await workspaceOwner());
    return json({ reports: data.reports });
  });
}
