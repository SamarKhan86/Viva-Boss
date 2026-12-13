import { handle } from "../../../../lib/viva/http";
import {
  getMaterialContext,
  deleteMaterial,
} from "../../../../lib/documents/material";
export const runtime = "nodejs";
type Params = { params: Promise<{ id: string }> };
export function GET(req: Request, { params }: Params) {
  const query = new URL(req.url).searchParams;
  return handle(req, async () =>
    getMaterialContext((await params).id, query.get("topic") ?? "", {
      chunk: query.has("chunk") ? Number(query.get("chunk")) : undefined,
    }),
  );
}
export function DELETE(req: Request, { params }: Params) {
  return handle(req, async () => deleteMaterial((await params).id));
}
