import { AsyncLocalStorage } from "node:async_hooks";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { Fault } from "./error";

export const identity = new AsyncLocalStorage<string>();
let database: DatabaseSync;
function db() {
  if (!database) {
    const dir = process.env.VIVA_DATA_DIR || ".viva";
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    database = new DatabaseSync(join(dir, "data.db"));
    database.exec(`PRAGMA busy_timeout=3000;
 PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, owner TEXT, kind TEXT, body TEXT, version INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS limits(bucket TEXT PRIMARY KEY, minute INTEGER, hits INTEGER);`);
  }
  return database;
}
function owner() {
  const value = identity.getStore();
  if (!value) throw new Fault(401, "unauthorized");
  return value;
}
export function limit(bucket: string, max: number) {
  const minute = Math.floor(Date.now() / 60000);
  db().prepare("DELETE FROM limits WHERE minute < ?").run(minute);
  const row = db()
    .prepare(
      "INSERT INTO limits VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits",
    )
    .get(bucket, minute)!;
  if (Number(row.hits) > max) throw new Fault(429, "rate_limited");
}
export function insert(
  kind: "session" | "material",
  id: string,
  value: unknown,
) {
  db()
    .prepare("INSERT INTO records(kind,id,owner,body) VALUES(?,?,?,?)")
    .run(kind, id, owner(), JSON.stringify(value));
}
export function read<T>(kind: "session" | "material", id: string) {
  const row = db()
    .prepare(
      "SELECT body,version FROM records WHERE id=? AND owner=? AND kind=?",
    )
    .get(id, owner(), kind);
  if (!row) throw new Fault(404, "not_found");
  return {
    value: JSON.parse(String(row.body)) as T,
    version: Number(row.version),
  };
}
export function save(id: string, version: number, value: unknown) {
  const result = db()
    .prepare(
      "UPDATE records SET body=?, version=version+1 WHERE id=? AND owner=? AND version=? AND kind='session'",
    )
    .run(JSON.stringify(value), id, owner(), version);
  if (!result.changes) throw new Fault(409, "stale_question");
}
export function remove(id: string) {
  if (
    !db()
      .prepare("DELETE FROM records WHERE id=? AND owner=? AND kind='material'")
      .run(id, owner()).changes
  )
    throw new Fault(404, "not_found");
}
