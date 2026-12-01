import type { PublicDrop } from "@/lib/api";
import { db } from "@/lib/server/db";
import { deleteDrop, publicDrop } from "@/lib/server/drops";
import { fail, json, refuse } from "@/lib/server/http";
import { isAdmin, sessionAddress } from "@/lib/server/session";

type Ctx = { params: Promise<{ id: string }> };

/** What the download page needs: 404 when the drop is missing, expired, used up or not live yet. */
export async function GET(_req: Request, { params }: Ctx) {
  const drop = await publicDrop(await db(), (await params).id);
  return drop ? json(drop satisfies PublicDrop) : fail(404, "This drop doesn't exist, has expired or was used up.");
}

/** Deletes the owner's drop (an admin may delete any). Its chunks leave storage with the next sweep. */
export async function DELETE(req: Request, { params }: Ctx) {
  const refused = refuse(req);
  if (refused) return refused;
  const address = sessionAddress(req);
  if (!address) return fail(401, "Sign in with your wallet first.");
  const ok = await deleteDrop(await db(), (await params).id, address, isAdmin(address));
  return ok ? json({ ok: true }) : fail(404, "You have no drop with that link.");
}
