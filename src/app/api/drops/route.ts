import type { CreateDropResponse, MyDropsResponse } from "@/lib/api";
import { db } from "@/lib/server/db";
import { createDrop, listMine } from "@/lib/server/drops";
import { fail, json, rateLimit, readJson } from "@/lib/server/http";
import { sessionAddress } from "@/lib/server/session";
import { storageConfigured, uploadUrls } from "@/lib/server/storage";

const signInFirst = () => fail(401, "Sign in with your wallet first.");

/** Starts a drop: checks the limits and the wallet's quota, then hands out one upload URL per chunk. */
export async function POST(req: Request) {
  const body = rateLimit(req, "create", 20) ?? (await readJson(req));
  if (body instanceof Response) return body;
  const owner = sessionAddress(req);
  if (!owner) return signInFirst();
  if (!storageConfigured()) return fail(503, "File storage is not configured yet. No file was uploaded.");
  const r = await createDrop(await db(), owner, body);
  if ("error" in r) return fail(400, r.error);
  return json({ id: r.id, uploadUrls: await uploadUrls(r.id, r.lengths) } satisfies CreateDropResponse);
}

/** The wallet's drops, newest first, and the bytes its live ones hold. */
export async function GET(req: Request) {
  const owner = sessionAddress(req);
  return owner ? json((await listMine(await db(), owner)) satisfies MyDropsResponse) : signInFirst();
}
