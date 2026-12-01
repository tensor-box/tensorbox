import type { DownloadResponse, PublicDrop } from "@/lib/api";
import { TAG_BYTES, type Box } from "@/lib/crypto";
import { api, transfer } from "./http";

type PickerWindow = { showSaveFilePicker?: (options?: { suggestedName?: string }) => Promise<FileSystemFileHandle> };

/** Without a save picker the whole file is built in memory, so bigger files are refused. */
export const IN_MEMORY_MAX = 1024 ** 3;

/** Chrome and Edge on desktop can write straight to disk, so size doesn't matter there. */
export function canStream(): boolean {
  return typeof (window as PickerWindow).showSaveFilePicker === "function";
}

/**
 * Downloads, decrypts and saves a drop. Counts one download. Call it from a click: the save picker
 * needs the user's gesture, so it opens before anything else. Throws AbortError if the picker is closed.
 */
export async function saveDrop(drop: PublicDrop, box: Box, name: string, onProgress: (fraction: number) => void) {
  const stream = canStream();
  if (!stream && drop.size > IN_MEMORY_MAX) {
    throw new Error("This file is over 1 GB, too big for this browser to hold. Open the link in Chrome or Edge on a computer.");
  }
  const out = stream
    ? await (await (window as PickerWindow).showSaveFilePicker!({ suggestedName: name })).createWritable()
    : null;
  try {
    const { urls } = await api<DownloadResponse>(`/api/drops/${drop.id}/download`, "POST");
    const count = drop.chunkCount;
    const total = drop.size + count * TAG_BYTES;
    const parts: Uint8Array<ArrayBuffer>[] = [];
    let done = 0;
    let pending = transfer(urls[0], null, (n) => onProgress(n / total));
    for (let i = 0; i < count; i++) {
      const sealed = await pending;
      done += sealed.length;
      if (i + 1 < count) {
        // Fetch the next chunk while this one is decrypted and written.
        pending = transfer(urls[i + 1], null, (n) => onProgress((done + n) / total));
        pending.catch(() => {});
      }
      // Decrypting also proves each chunk is intact, in order, and that none is missing.
      const plain = await box.decrypt(i, i === count - 1, sealed).catch(() => {
        throw new Error("This file failed its integrity check, so it wasn't saved. It may have been damaged in storage.");
      });
      if (out) await out.write(plain);
      else parts.push(plain);
    }
    if (out) return await out.close();
    const a = document.createElement("a");
    // Always octet-stream: the file is saved, never rendered on this origin.
    a.href = URL.createObjectURL(new Blob(parts, { type: "application/octet-stream" }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  } catch (e) {
    await out?.abort().catch(() => {}); // drop the half-written file instead of leaving a broken one
    throw e;
  }
}
