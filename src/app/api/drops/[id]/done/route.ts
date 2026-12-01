import type { DoneResponse } from "@/lib/api";
import { db } from "@/lib/server/db";
import { markDone } from "@/lib/server/drops";
import { fail, json, refuse } from "@/lib/server/http";
import { sessionAddress } from "@/lib/server/session";

/** The owner says every chunk is uploaded, so the drop goes live. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const refused = refuse(req);
  if (refused) return refused;
  const owner = sessionAddress(req);
  if (!owner) return fail(401, "Sign in with your wallet first.");
  const expiresAt = await markDone(await db(), owner, (await params).id);
  return expiresAt === null ? fail(404, "You have no drop with that link.") : json({ ok: true, expiresAt } satisfies DoneResponse);
}
