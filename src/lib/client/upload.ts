import { LIMITS, type CreateDropRequest, type CreateDropResponse, type DoneResponse, type ExpiryDays } from "@/lib/api";
import { TAG_BYTES, b64u, newFileKey, openBox, wrapKey } from "@/lib/crypto";
import { bytes } from "./format";
import { api, transfer } from "./http";
import { getVault } from "./wallet";

export type Sealed = { id: string; link: string; expiresAt: number; recoverable: boolean };

/**
 * Encrypts `file` in this tab and uploads only ciphertext, 3 chunks in flight, reading one chunk at a time.
 * `onProgress` gets the fraction of ciphertext bytes uploaded. The key goes into the returned link's `#` only.
 */
export async function uploadDrop(
  file: File,
  options: { expiresInDays: ExpiryDays; maxDownloads: number | null },
  onProgress: (fraction: number) => void,
): Promise<Sealed> {
  if (file.size > LIMITS.maxDropBytes) throw new Error(`This file is ${bytes(file.size)}. A drop holds up to 2 GB.`);

  const fileKey = newFileKey();
  const box = await openBox(fileKey);
  const vault = getVault();
  const chunkCount = Math.max(1, Math.ceil(file.size / LIMITS.chunkBytes));
  const request: CreateDropRequest = {
    size: file.size,
    chunkCount,
    ...options,
    meta: await box.encryptMeta({ name: file.name, type: file.type, size: file.size }),
    ownerKey: vault ? await wrapKey(vault, fileKey) : null,
  };
  const { id, uploadUrls } = await api<CreateDropResponse>("/api/drops", "POST", request);

  const total = file.size + chunkCount * TAG_BYTES;
  const sent = new Array<number>(chunkCount).fill(0);
  const report = () => onProgress(sent.reduce((a, b) => a + b, 0) / total);
  let next = 0;
  const worker = async () => {
    while (next < chunkCount) {
      const i = next++;
      const start = i * LIMITS.chunkBytes;
      const plain = new Uint8Array(await file.slice(start, start + LIMITS.chunkBytes).arrayBuffer());
      const sealed = await box.encrypt(i, i === chunkCount - 1, plain);
      for (let attempt = 1; ; attempt++) {
        try {
          await transfer(uploadUrls[i], sealed, (n) => {
            sent[i] = n;
            report();
          });
          break;
        } catch (e) {
          sent[i] = 0;
          if (attempt === 3) throw e;
        }
      }
      sent[i] = sealed.length;
      report();
    }
  };
  try {
    await Promise.all([worker(), worker(), worker()]);
  } catch (e) {
    next = chunkCount; // stop the other workers after their current chunk
    throw e;
  }

  const { expiresAt } = await api<DoneResponse>(`/api/drops/${id}/done`, "POST");
  return { id, expiresAt, link: `${window.location.origin}/d/${id}#${b64u.encode(fileKey)}`, recoverable: !!vault };
}
