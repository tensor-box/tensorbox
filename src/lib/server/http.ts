/** Helpers for the API routes: JSON answers, same-site checks and per-IP rate limits. */
import { siteOrigins } from "./session";

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

/** An ApiError the UI shows as is. */
export const fail = (status: number, error: string) => json({ error }, status);

/**
 * A refusal for a POST or DELETE from another site (SameSite=Lax already keeps the cookie off it) or
 * with a body that isn't JSON, else null.
 */
export function refuse(req: Request): Response | null {
  const origin = req.headers.get("origin");
  if (origin && !siteOrigins(req).includes(origin)) return fail(403, "Use tensorBox from its own site.");
  const type = req.headers.get("content-type");
  if (type && !/^application\/json\b/i.test(type)) return fail(415, "Send the request as JSON.");
  return null;
}

/** The JSON body of a same-site request, or a refusal (a Response). */
export async function readJson(req: Request): Promise<unknown> {
  const refused = refuse(req) ?? (req.headers.get("content-type") ? null : fail(415, "Send the request as JSON."));
  if (refused) return refused;
  const tooBig = () => fail(413, "That request is too big.");
  if (Number(req.headers.get("content-length")) > 65_536) return tooBig();
  const text = await req.text();
  if (text.length > 65_536) return tooBig();
  try {
    return JSON.parse(text);
  } catch {
    return fail(400, "Send the request as JSON.");
  }
}

/** The caller's IP. Vercel sets x-forwarded-for to the real client; elsewhere anyone could forge it, so all share one. */
const ip = (req: Request) => (process.env.VERCEL ? req.headers.get("x-forwarded-for")?.split(",")[0].trim() : null) || "local";

const hits = new Map<string, { n: number; until: number }>();

/**
 * A 429 once this IP has made `max` requests to `name` in the current minute, else null.
 * ponytail: in memory, so per instance and reset on cold starts; move to Redis if abuse gets past it.
 */
export function rateLimit(req: Request, name: string, max: number): Response | null {
  const now = Date.now();
  if (hits.size > 10_000) for (const [k, h] of hits) if (h.until <= now) hits.delete(k);
  const key = `${name} ${ip(req)}`;
  const h = hits.get(key);
  if (!h || h.until <= now) hits.set(key, { n: 1, until: now + 60_000 });
  else if (++h.n > max) return fail(429, "Too many requests from your network. Wait a minute and try again.");
  return null;
}
