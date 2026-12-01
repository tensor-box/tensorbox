import { db } from "@/lib/server/db";
import { json, rateLimit } from "@/lib/server/http";
import { newNonce } from "@/lib/server/session";

/** A single-use sign-in nonce, good for 10 minutes. */
export async function GET(req: Request) {
  return rateLimit(req, "auth", 20) ?? json({ nonce: await newNonce(await db()) });
}
