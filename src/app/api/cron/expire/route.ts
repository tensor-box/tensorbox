import { createHash, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/server/db";
import { forget, sweepable } from "@/lib/server/drops";
import { fail, json } from "@/lib/server/http";
import { deleteObjects } from "@/lib/server/storage";

const sha256 = (s: string) => createHash("sha256").update(s).digest();

/**
 * Daily at 03:00 UTC (vercel.json; Vercel's Hobby plan allows no more often): deletes the chunks, then the rows,
 * of drops that were deleted, ended over 20 minutes ago or never finished uploading. Vercel sends
 * `Authorization: Bearer $CRON_SECRET`; anything else is refused, so any scheduler can call it the same way.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return fail(503, "Set CRON_SECRET to run this.");
  if (!timingSafeEqual(sha256(req.headers.get("authorization") ?? ""), sha256(`Bearer ${secret}`)))
    return fail(401, "Wrong or missing cron secret.");
  const d = await db();
  const found = await sweepable(d);
  let removed = 0;
  for (const { id, chunkCount } of found) {
    if (!(await deleteObjects(id, chunkCount))) continue; // left for the next run
    await forget(d, id);
    removed++;
  }
  return json({ found: found.length, removed });
}
