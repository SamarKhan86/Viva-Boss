import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

const cookieName = "viva-workspace";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function workspaceOwner(create = false) {
  const jar = await cookies();
  let token = jar.get(cookieName)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    if (!create) throw new HttpError(401, "Open Viva Boss to start a browser session.");
    token = randomBytes(32).toString("hex");
    jar.set(cookieName, token, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.VERCEL === "1",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return createHash("sha256").update(token).digest("hex");
}

export async function handleApi(run: () => Promise<NextResponse>) {
  try {
    return await run();
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    if (error instanceof ZodError || error instanceof SyntaxError) {
      return json({ error: "Check the request fields and try again." }, 400);
    }
    return json({ error: "Viva Boss is temporarily unavailable. Please try again." }, 503);
  }
}
