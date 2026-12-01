import type { ReportRequest } from "@/lib/api";
import { db } from "@/lib/server/db";
import { report } from "@/lib/server/drops";
import { fail, json, rateLimit, readJson } from "@/lib/server/http";

/** Anyone with the link can report a drop; an admin can then delete it without reading it. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const body = rateLimit(req, "report", 5) ?? (await readJson(req));
  if (body instanceof Response) return body;
  const reason = (body as Partial<ReportRequest> | null)?.reason;
  if (typeof reason !== "string" || !reason.trim() || reason.length > 1_000) return fail(400, "Say why, in up to 1,000 characters.");
  const ok = await report(await db(), (await params).id, reason.trim());
  return ok ? json({ ok: true }) : fail(404, "This drop doesn't exist.");
}
