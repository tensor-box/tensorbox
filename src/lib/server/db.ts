/**
 * tensorBox's database: Postgres at DATABASE_URL (Neon's pooled URL on Vercel), else PGlite (Postgres in
 * WebAssembly) at TAOBOX_DB_PATH (default .data/db; "memory://" keeps it in memory).
 * Pure on purpose: no Next.js or `@/` imports, so `node scripts/server-check.ts` runs it as is.
 */
import { mkdirSync } from "node:fs";
import postgres from "postgres";

/** `query` returns the rows of one parameterized statement; BIGINT (and SUM's NUMERIC) come back as numbers. */
export type Query = { query: <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]> };
/** `tx` runs `fn` in one transaction on one connection; a throw rolls it back. */
export type Db = Query & { tx: <T>(fn: (t: Query) => Promise<T>) => Promise<T> };

// Times are ms since epoch, sizes plaintext bytes. meta and owner_key are ciphertext only the browser can open.
// Sent as one message, so it runs as one implicit transaction: Postgres finishes (or rolls back) all of it
// even if this instance freezes mid-way, and the lock timeout keeps it from waiting forever on a busy table.
const SCHEMA = `
SET LOCAL lock_timeout = '5s';
CREATE TABLE IF NOT EXISTS drops (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  size BIGINT NOT NULL,
  chunk_count INT NOT NULL,
  chunk_bytes INT NOT NULL,
  meta TEXT NOT NULL,
  owner_key TEXT,
  expires_at BIGINT NOT NULL,
  max_downloads INT,
  downloads INT NOT NULL DEFAULT 0,
  ready BOOLEAN NOT NULL DEFAULT false,
  created_at BIGINT NOT NULL,
  deleted_at BIGINT
);
CREATE INDEX IF NOT EXISTS drops_by_owner ON drops (owner);
CREATE TABLE IF NOT EXISTS nonces (nonce TEXT PRIMARY KEY, expires_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS reports (id SERIAL PRIMARY KEY, drop_id TEXT NOT NULL, reason TEXT NOT NULL, created_at BIGINT NOT NULL)`;

/** Opens the database and makes its tables if they're missing. */
export async function openDb(env: Record<string, string | undefined>): Promise<Db> {
  let d: Db;
  let exec: (text: string) => Promise<unknown>;
  if (env.DATABASE_URL) {
    // Neon's pooled URL goes through PgBouncer, which can't keep prepared statements. Idle connections
    // close, so an instance thawed after a while doesn't write to a dead socket.
    const sql = postgres(env.DATABASE_URL, {
      prepare: false,
      max: 3,
      idle_timeout: 20,
      connect_timeout: 10,
      onnotice: () => {},
      types: { bigint: { to: 20, from: [20, 1700], serialize: String, parse: Number } },
    });
    const on = (s: Pick<typeof sql, "unsafe">) => <T,>(text: string, params: unknown[] = []) =>
      s.unsafe<T[]>(text, params as postgres.ParameterOrJSON<number>[]);
    d = { query: on(sql), tx: <T,>(fn: (t: Query) => Promise<T>) => sql.begin((t) => fn({ query: on(t) })) as Promise<T> };
    exec = (text) => sql.unsafe(text); // no parameters: the simple protocol, which takes several statements
  } else {
    if (env.VERCEL) throw new Error("Production requires a persistent DATABASE_URL.");
    const dir = env.TAOBOX_DB_PATH || ".data/db";
    if (!dir.includes("://")) mkdirSync(dir, { recursive: true });
    const { PGlite } = await import("@electric-sql/pglite"); // only here, so a DATABASE_URL server never loads it
    const pg = await PGlite.create(dir, { parsers: { 20: Number, 1700: Number } });
    const on = (c: Pick<typeof pg, "query">) => async <T,>(text: string, params?: unknown[]) => (await c.query<T>(text, params)).rows;
    d = { query: on(pg), tx: (fn) => pg.transaction((t) => fn({ query: on(t) })) };
    exec = (text) => pg.exec(text);
  }
  // The schema lands all at once, so one table stands for all of it; once there, opening takes no locks.
  const [{ ok }] = await d.query<{ ok: boolean }>("SELECT to_regclass('reports') IS NOT NULL AS ok");
  if (!ok) await exec(SCHEMA);
  return d;
}

// Each route is bundled on its own; globalThis is what they share (two PGlites on one directory would clash).
const g = globalThis as unknown as { taoboxDb?: Promise<Db> };

/** The database, opened once per instance. A failed open is retried by the next call. */
export function db(): Promise<Db> {
  return (g.taoboxDb ??= openDb(process.env).catch((e: unknown) => {
    g.taoboxDb = undefined;
    throw e;
  }));
}
