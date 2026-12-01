import type { Me } from "@/lib/api";
import { db } from "@/lib/server/db";
import { fail, json, rateLimit, readJson } from "@/lib/server/http";
import { sessionCookie, signIn } from "@/lib/server/session";

/** Sign-In with Ethereum: checks the signed message, then sets the 7-day session cookie. */
export async function POST(req: Request) {
  const body = rateLimit(req, "auth", 20) ?? (await readJson(req));
  if (body instanceof Response) return body;
  const { message, signature } = (body ?? {}) as { message?: unknown; signature?: unknown };
  if (typeof message !== "string" || message.length > 2_000 || typeof signature !== "string" || !/^0x[0-9a-fA-F]{130,20000}$/.test(signature))
    return fail(400, "Send the signed sign-in message and its signature.");
  const r = await signIn(await db(), req, message, signature as `0x${string}`);
  if ("error" in r) return fail(401, r.error);
  return json({ address: r.address } satisfies Me, 200, { "Set-Cookie": sessionCookie(r.address) });
}
