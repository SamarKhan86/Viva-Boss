import { handleApi, json, workspaceOwner } from "@/lib/api";
import { deleteWorkspace } from "@/lib/storage/store";
import { hasAiProvider } from "@/lib/ai/providers";

export function GET() {
  return handleApi(async () => {
    await workspaceOwner(true);
    return json({ simulation: !hasAiProvider() });
  });
}

export function DELETE() {
  return handleApi(async () => {
    const owner = await workspaceOwner();
    await deleteWorkspace(owner);
    return json({ deleted: true });
  });
}
