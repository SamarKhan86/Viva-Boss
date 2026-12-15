import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createClient } from "@supabase/supabase-js";
import { BlobPreconditionFailedError, del, get, put } from "@vercel/blob";
import type { FinalReport, StudyMaterial, VivaSession } from "@/types/viva";

interface Workspace {
  materials: StudyMaterial[];
  sessions: VivaSession[];
  reports: FinalReport[];
}

interface Snapshot {
  revision: string | null;
  etag?: string;
  data: Workspace;
}

function empty(): Snapshot {
  return { revision: null, data: { materials: [], sessions: [], reports: [] } };
}

function database() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) return createClient(url, key, { auth: { persistSession: false } });
  if (url || key) throw new Error("Supabase storage is not configured.");
  return null;
}

// shortcut: on Vercel without Supabase, data lives in the instance's temp dir and can vanish; set SUPABASE_* for real persistence.
function dataDir() {
  return process.env.VERCEL ? join(tmpdir(), "viva-data") : join(process.cwd(), ".data");
}

function localPath(owner: string) {
  if (!/^[a-f0-9]{64}$/.test(owner)) throw new Error("Invalid workspace identifier.");
  return join(dataDir(), owner + ".json");
}

function readLocal(owner: string): Snapshot {
  try {
    return JSON.parse(readFileSync(localPath(owner), "utf8")) as Snapshot;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return empty();
    throw error;
  }
}

// Vercel Blob: shared across serverless instances, used when Supabase is not configured.
const blobEnabled = () => !process.env.SUPABASE_URL && !!process.env.BLOB_READ_WRITE_TOKEN;
const blobPath = (owner: string) => "workspaces/" + localPath(owner).split("/").pop();

async function readBlob(owner: string): Promise<Snapshot> {
  const result = await get(blobPath(owner), { access: "private", useCache: false });
  if (!result || result.statusCode !== 200) return empty();
  const snapshot = JSON.parse(await new Response(result.stream).text()) as Snapshot;
  return { ...snapshot, etag: result.blob.etag };
}

export async function readWorkspace(owner: string): Promise<Snapshot> {
  if (blobEnabled()) return readBlob(owner);
  const client = database();
  if (!client) return readLocal(owner);

  const { data, error } = await client.from("viva_workspaces")
    .select("revision, data").eq("owner", owner).maybeSingle();
  if (error) throw error;
  return data ? (data as Snapshot) : empty();
}

export async function saveWorkspace(owner: string, previous: Snapshot): Promise<boolean> {
  const next = { revision: randomUUID(), data: previous.data };
  if (blobEnabled()) {
    // Background preparation and answer submission can write at the same time.
    try {
      await put(blobPath(owner), JSON.stringify(next), {
        access: "private", ifMatch: previous.etag, addRandomSuffix: false, contentType: "application/json",
      });
      return true;
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError) return false;
      throw error;
    }
  }
  const client = database();
  if (!client) {
    if (readLocal(owner).revision !== previous.revision) return false;
    const path = localPath(owner);
    const temporary = path + "." + next.revision;
    mkdirSync(dataDir(), { recursive: true, mode: 0o700 });
    writeFileSync(temporary, JSON.stringify(next), { mode: 0o600 });
    renameSync(temporary, path);
    return true;
  }

  const rows = client.from("viva_workspaces");
  if (previous.revision === null) {
    const { error } = await rows.insert({ owner, ...next });
    if (error?.code === "23505") return false;
    if (error) throw error;
    return true;
  }
  const { data, error } = await rows.update(next).eq("owner", owner)
    .eq("revision", previous.revision).select("revision");
  if (error) throw error;
  return data.length === 1;
}

export async function deleteWorkspace(owner: string): Promise<void> {
  if (blobEnabled()) return del(blobPath(owner));
  const client = database();
  if (!client) {
    try {
      unlinkSync(localPath(owner));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    return;
  }
  const { error } = await client.from("viva_workspaces").delete().eq("owner", owner);
  if (error) throw error;
}
