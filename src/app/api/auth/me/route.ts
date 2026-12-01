import type { Me } from "@/lib/api";
import { fail, json } from "@/lib/server/http";
import { sessionAddress } from "@/lib/server/session";

/** The signed-in wallet, or 401. */
export function GET(req: Request) {
  const address = sessionAddress(req);
  return address ? json({ address } satisfies Me) : fail(401, "Sign in with your wallet first.");
}
