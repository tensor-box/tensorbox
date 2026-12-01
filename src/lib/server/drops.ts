/**
 * Drops, reports and the expiry sweep, over the database (./db.ts). Pure on purpose: no Next.js or `@/`
 * imports, so `node scripts/server-check.ts` runs it as is. Owners are lowercase wallet addresses.
 */
import { randomBytes } from "node:crypto";
// @ts-expect-error -- Node's type stripping needs the .ts extension; the shared tsconfig doesn't allow it
import { LIMITS, type ExpiryDays, type MyDrop, type MyDropsResponse, type PublicDrop } from "../api.ts";
import type { Db, Query } from "./db";

const DAY = 86_400_000;
/** Bytes AES-GCM adds to each encrypted chunk (src/lib/crypto.ts TAG_BYTES). */
const TAG = 16;
/** How long a drop's objects outlive its end: its download URLs last 15 minutes. */
const GRACE = 20 * 60_000;
/** Not deleted, not expired, not used up. $2 is now. */
const LIVE = "deleted_at IS NULL AND expires_at > $2 AND (max_downloads IS NULL OR downloads < max_downloads)";
const B64U = /^[\w-]+$/;
const int = (n: unknown, min: number, max: number): n is number => Number.isSafeInteger(n) && (n as number) >= min && (n as number) <= max;

/** Bytes the wallet's live drops hold, unfinished uploads included (they keep their space until swept). */
async function usedBytes(d: Query, owner: string, now: number): Promise<number> {
  const [{ used }] = await d.query<{ used: number }>(`SELECT COALESCE(SUM(size), 0) AS used FROM drops WHERE owner = $1 AND ${LIVE}`, [owner, now]);
  return used;
}

/** Each chunk's ciphertext length in order: full chunks, then the rest, each plus the tag. An empty file is one empty chunk. */
export function chunkLengths(size: number): number[] {
  const count = Math.max(1, Math.ceil(size / LIMITS.chunkBytes));
  return Array.from({ length: count }, (_, i) => (i < count - 1 ? LIMITS.chunkBytes : size - (count - 1) * LIMITS.chunkBytes) + TAG);
}

/**
 * Checks a CreateDropRequest against the limits and the wallet's quota, then saves the drop (not live
 * until markDone) and returns each chunk's ciphertext length, to sign into its upload URL. The error is
 * safe to show as is.
 */
export async function createDrop(d: Db, owner: string, body: unknown, now = Date.now()): Promise<{ id: string; lengths: number[] } | { error: string }> {
  const b = (body ?? {}) as Record<string, unknown>;
  const { size, chunkCount, expiresInDays, meta } = b;
  const maxDownloads = b.maxDownloads ?? null;
  const ownerKey = b.ownerKey ?? null;
  if (!int(size, 0, LIMITS.maxDropBytes)) return { error: "A drop can hold up to 2 GB." };
  const lengths = chunkLengths(size);
  if (chunkCount !== lengths.length) return { error: "The chunk count doesn't match the file size." };
  if (!LIMITS.expiryDays.includes(expiresInDays as ExpiryDays)) return { error: "A drop lasts 1, 3 or 7 days." };
  if (maxDownloads !== null && !int(maxDownloads, 1, LIMITS.maxDownloadsCap)) return { error: "Limit downloads to between 1 and 1,000, or not at all." };
  if (typeof meta !== "string" || meta.length > 8192 || !B64U.test(meta)) return { error: "The file's encrypted details are missing or too long." };
  if (ownerKey !== null && (typeof ownerKey !== "string" || ownerKey.length > 512 || !B64U.test(ownerKey)))
    return { error: "Your copy of the key is malformed." };
  const id = randomBytes(16).toString("base64url");
  const saved = await d.tx(async (t) => {
    // The wallet's creates run one at a time on any instance, so parallel ones can't pass the quota
    // together. Both the lock and the settings end with this transaction. Postgres ends it if it sits
    // idle, such as an instance frozen mid-way, so it can't hold the lock up.
    await t.query("SET LOCAL lock_timeout = '5s'");
    await t.query("SET LOCAL idle_in_transaction_session_timeout = '10s'");
    await t.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [owner]);
    if ((await usedBytes(t, owner, now)) + size > LIMITS.maxLiveBytesPerWallet) return false;
    await t.query(
      `INSERT INTO drops (id, owner, size, chunk_count, chunk_bytes, meta, owner_key, expires_at, max_downloads, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [id, owner, size, chunkCount, LIMITS.chunkBytes, meta, ownerKey, now + (expiresInDays as number) * DAY, maxDownloads, now],
    );
    return true;
  });
  if (!saved) return { error: "Your live drops can hold up to 5 GB in all. Delete some, or wait for them to expire." };
  return { id, lengths };
}

/** The owner's drop goes live: when it expires, or null when it isn't theirs or is gone. */
export async function markDone(d: Db, owner: string, id: string, now = Date.now()): Promise<number | null> {
  const [row] = await d.query<{ expires_at: number }>(
    "UPDATE drops SET ready = true WHERE id = $1 AND owner = $3 AND deleted_at IS NULL AND expires_at > $2 RETURNING expires_at",
    [id, now, owner],
  );
  return row?.expires_at ?? null;
}

/** The wallet's drops, newest first (ended ones stay until swept), and the bytes its live ones hold. */
export async function listMine(d: Db, owner: string, now = Date.now()): Promise<MyDropsResponse> {
  const drops = await d.query<MyDrop>(
    `SELECT id, size, created_at AS "createdAt", expires_at AS "expiresAt", downloads, max_downloads AS "maxDownloads",
       meta, owner_key AS "ownerKey", ready
     FROM drops WHERE owner = $1 AND deleted_at IS NULL ORDER BY created_at DESC`,
    [owner],
  );
  return { drops, usedBytes: await usedBytes(d, owner, now) };
}

/** What the download page needs, or null unless the drop is live and ready. */
export async function publicDrop(d: Db, id: string, now = Date.now()): Promise<PublicDrop | null> {
  const [row] = await d.query<PublicDrop>(
    `SELECT id, size, chunk_count AS "chunkCount", chunk_bytes AS "chunkBytes", meta, expires_at AS "expiresAt",
       max_downloads - downloads AS "downloadsLeft"
     FROM drops WHERE id = $1 AND ready AND ${LIVE}`,
    [id, now],
  );
  return row ?? null;
}

/**
 * Counts one download of a live, ready drop in one atomic UPDATE: its chunk count, or null once it's gone
 * or used up. The download that uses it up also ends it now, so the sweep removes it after GRACE.
 */
export async function countDownload(d: Db, id: string, now = Date.now()): Promise<number | null> {
  const [row] = await d.query<{ chunk_count: number }>(
    `UPDATE drops SET downloads = downloads + 1, expires_at = CASE WHEN downloads + 1 >= max_downloads THEN $2 ELSE expires_at END
     WHERE id = $1 AND ready AND ${LIVE} RETURNING chunk_count`,
    [id, now],
  );
  return row?.chunk_count ?? null;
}

/** Deletes the owner's drop, or any drop for an admin: false when there's no such drop. Its objects go with the next sweep. */
export async function deleteDrop(d: Db, id: string, by: string, admin: boolean, now = Date.now()): Promise<boolean> {
  const rows = await d.query("UPDATE drops SET deleted_at = $2 WHERE id = $1 AND deleted_at IS NULL AND (owner = $3 OR $4) RETURNING 1", [id, now, by, admin]);
  return rows.length === 1;
}

/** Files a report on a drop that exists: false when it doesn't. */
export async function report(d: Db, id: string, reason: string, now = Date.now()): Promise<boolean> {
  const rows = await d.query(
    "INSERT INTO reports (drop_id, reason, created_at) SELECT $1, $2, $3 WHERE EXISTS (SELECT 1 FROM drops WHERE id = $1 AND deleted_at IS NULL) RETURNING 1",
    [id, reason, now],
  );
  return rows.length === 1;
}

/** Drops whose objects can go (deleted, ended over GRACE ago, or unfinished after a day), 100 a run. */
export async function sweepable(d: Db, now = Date.now()): Promise<{ id: string; chunkCount: number }[]> {
  return d.query(
    `SELECT id, chunk_count AS "chunkCount" FROM drops
     WHERE deleted_at IS NOT NULL OR expires_at <= $1 OR (NOT ready AND created_at <= $2) LIMIT 100`,
    [now - GRACE, now - DAY],
  );
}

/** Forgets a swept drop once its objects are gone. */
export async function forget(d: Db, id: string): Promise<void> {
  await d.query("DELETE FROM drops WHERE id = $1", [id]);
}
