import { handle, payload } from "../../../../lib/viva/http";
import { upload } from "../../../../lib/documents/material";
export const runtime = "nodejs";
export function POST(req: Request) {
  return handle(req, async () => upload(await payload(req, true)));
}
