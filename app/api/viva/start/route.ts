import { handle, payload } from "../../../../lib/viva/http";
import { start } from "../../../../lib/viva/engine";
export const runtime = "nodejs";
export const maxDuration = 60;
export function POST(req: Request) {
  return handle(req, async () => start(await payload(req)));
}
