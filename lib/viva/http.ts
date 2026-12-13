import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { identity, limit } from "./store";
import { Fault } from "./error";

export async function payload(req: Request, upload = false) {
  const max = upload ? 5 * 1024 * 1024 + 16384 : 32768;
  if (Number(req.headers.get("content-length")) > max)
    throw new Fault(413, "too_large");
  const reader = req.body?.getReader();
  if (!reader) throw new Fault(400, "missing_body");
  const parts: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      void reader.cancel();
      throw new Fault(413, "too_large");
    }
    parts.push(value);
  }
  const type = req.headers.get("content-type") || "";
  const body = new Response(Buffer.concat(parts), {
    headers: { "Content-Type": type },
  });
  try {
    if (upload && type.startsWith("multipart/form-data"))
      return await body.formData();
    if (type.split(";")[0] === "application/json") return await body.json();
  } catch {
    throw new Fault(400, "invalid_body");
  }
  throw new Fault(415, "unsupported_type");
}
export async function handle(req: Request, fn: () => Promise<unknown>) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  try {
    const origin = req.headers.get("origin");
    if (
      origin &&
      origin !== new URL(req.url).origin &&
      origin !== process.env.VIVA_ORIGIN
    )
      throw new Fault(403, "origin_denied");
    const token = req.headers
      .get("cookie")
      ?.match(/(?:^|;\s*)viva=([a-f0-9]{64})(?:;|$)/)?.[1];
    const secret = token || randomBytes(32).toString("hex");
    const user = createHash("sha256").update(secret).digest("hex");
    limit("global", 240);
    limit(user, 30);
    const result = await identity.run(user, fn);
    if (!token)
      headers.set(
        "Set-Cookie",
        "viva=" +
          secret +
          "; HttpOnly; Path=/; SameSite=Strict; Max-Age=86400" +
          (req.url.startsWith("https:") ||
          process.env.VIVA_ORIGIN?.startsWith("https:")
            ? "; Secure"
            : ""),
      );
    return Response.json(result, { headers });
  } catch (e) {
    const fault =
      e instanceof Fault
        ? e
        : e instanceof z.ZodError
          ? new Fault(400, "invalid_input")
          : new Fault(500, "internal_error");
    return Response.json(
      { error: fault.message },
      { status: fault.status, headers },
    );
  }
}
