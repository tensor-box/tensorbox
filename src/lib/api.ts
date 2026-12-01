/**
 * The contract between tensorBox's browser code and its server (lead only: change it here first).
 * Every error is `{ error: string }`, safe to show as is. `meta` and `ownerKey` are base64url
 * ciphertext made by src/lib/crypto.ts: the server stores them and never can read them.
 */

/** Limits the server enforces. The browser reads them only to fail early. */
export const LIMITS = {
  /** Plaintext bytes in one drop. */
  maxDropBytes: 2 * 1024 ** 3,
  /** Plaintext bytes of live drops one wallet may hold at once. */
  maxLiveBytesPerWallet: 5 * 1024 ** 3,
  /** Plaintext bytes per chunk. Each encrypted chunk is 16 bytes longer (the AES-GCM tag). */
  chunkBytes: 8 * 1024 ** 2,
  expiryDays: [1, 3, 7] as const,
  maxDownloadsCap: 1000,
};

export type ExpiryDays = (typeof LIMITS.expiryDays)[number];

/** POST /api/drops (signed in). */
export type CreateDropRequest = {
  /** Plaintext bytes. */
  size: number;
  /** ceil(size / chunkBytes), at least 1. */
  chunkCount: number;
  expiresInDays: ExpiryDays;
  /** Null: no limit. */
  maxDownloads: number | null;
  /** encryptMeta(...) output. */
  meta: string;
  /** wrapKey(vault, fileKey) output, or null when the wallet can't make a vault key. */
  ownerKey: string | null;
};
/** One pre-signed PUT URL per chunk, in order, valid for 1 hour. */
export type CreateDropResponse = { id: string; uploadUrls: string[] };

/** POST /api/drops/[id]/done (owner): every chunk is uploaded, so the drop goes live. */
export type DoneResponse = { ok: true; expiresAt: number };

/** GET /api/drops (signed in): the wallet's drops, newest first. Times are ms since epoch. */
export type MyDrop = {
  id: string;
  size: number;
  createdAt: number;
  expiresAt: number;
  downloads: number;
  maxDownloads: number | null;
  meta: string;
  ownerKey: string | null;
  ready: boolean;
};
export type MyDropsResponse = { drops: MyDrop[]; usedBytes: number };

/** GET /api/drops/[id] (anyone): what the download page needs. 404 when missing, expired, used up or not live. */
export type PublicDrop = {
  id: string;
  size: number;
  chunkCount: number;
  chunkBytes: number;
  meta: string;
  expiresAt: number;
  /** Null: no limit. */
  downloadsLeft: number | null;
};

/** POST /api/drops/[id]/download (anyone): counts one download; pre-signed GET URLs in chunk order, valid 15 minutes. */
export type DownloadResponse = { urls: string[] };

/** DELETE /api/drops/[id] (owner) and POST /api/drops/[id]/report (anyone, body ReportRequest) answer { ok: true }. */
export type ReportRequest = { reason: string };

/**
 * Wallet sign-in (Sign-In with Ethereum, chain 99901): GET /api/auth/nonce returns { nonce };
 * POST /api/auth/verify { message, signature } sets the session cookie and returns Me;
 * GET /api/auth/me returns Me or 401; POST /api/auth/logout ends the session.
 */
export type Me = { address: `0x${string}` };
export type ApiError = { error: string };
