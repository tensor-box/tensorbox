import { json, refuse } from "@/lib/server/http";
import { endSession } from "@/lib/server/session";

/** Ends the session in this browser. */
export function POST(req: Request) {
  return refuse(req) ?? json({ ok: true }, 200, { "Set-Cookie": endSession() });
}
