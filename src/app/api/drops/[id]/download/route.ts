import type { DownloadResponse } from "@/lib/api";
import { db } from "@/lib/server/db";
import { countDownload } from "@/lib/server/drops";
import { fail, json, rateLimit, refuse } from "@/lib/server/http";
import { downloadUrls } from "@/lib/server/storage";

/** Counts one download, then hands out a download URL per chunk, in order, valid 15 minutes. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const refused = rateLimit(req, "download", 30) ?? refuse(req);
  if (refused) return refused;
  const { id } = await params;
  const chunkCount = await countDownload(await db(), id);
  if (chunkCount === null) return fail(404, "This drop doesn't exist, has expired or was used up.");
  return json({ urls: await downloadUrls(id, chunkCount) } satisfies DownloadResponse);
}
