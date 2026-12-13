import { handle, payload } from "../../../../lib/viva/http";
import { advance } from "../../../../lib/viva/engine";
export const runtime = "nodejs";
export const maxDuration = 60;
export function POST(req: Request) {
  return handle(req, async () => advance("answer", await payload(req)));
}
