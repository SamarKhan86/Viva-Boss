import { handleApi, json, workspaceOwner } from "@/lib/api";
import { deleteWorkspace } from "@/lib/storage/store";
import { aiProvider } from "@/lib/ai/examiner";

export function GET() {
  return handleApi(async () => {
    await workspaceOwner(true);
    return json({ simulation: !aiProvider() });
  });
}

export function DELETE() {
  return handleApi(async () => {
    const owner = await workspaceOwner();
    await deleteWorkspace(owner);
    return json({ deleted: true });
  });
}
