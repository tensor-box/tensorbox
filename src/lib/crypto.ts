/**
 * tensorBox's browser crypto. WebCrypto only and no imports, so this one file runs in browsers and in plain
 * Node 22 (scripts/crypto-check.ts). Each drop has a random 32-byte file key that lives only in the
 * link's `#`; the server only ever gets what this file sealed.
 */

/** AES-GCM's tag: a sealed chunk is this many bytes longer than its plaintext. */
export const TAG_BYTES = 16;

export type Meta = { name: string; type: string; size: number };

export type Box = {
  encrypt(index: number, last: boolean, plain: Uint8Array): Promise<Uint8Array<ArrayBuffer>>;
  decrypt(index: number, last: boolean, sealed: Uint8Array): Promise<Uint8Array<ArrayBuffer>>;
  /** Returns base64url. */
  encryptMeta(meta: Meta): Promise<string>;
  decryptMeta(sealed: string): Promise<Meta>;
};

const subtle = crypto.subtle;
const utf8 = new TextEncoder();

// TS 5.9's DOM types take only ArrayBuffer-backed bytes; nobody hands this file shared memory.
const bytes = (b: Uint8Array) => b as Uint8Array<ArrayBuffer>;

export function newFileKey(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(32));
}

/** base64url without padding. */
export const b64u = {
  encode(b: Uint8Array): string {
    return btoa(Array.from(b, (x) => String.fromCharCode(x)).join(""))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  },
  decode(s: string): Uint8Array {
    // atob alone also takes "+", "/", "=" and spaces; it does throw on an impossible length.
    if (!/^[\w-]*$/.test(s)) throw new Error("Not base64url");
    return Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  },
};

/** HKDF-SHA256 (empty salt) into a non-extractable AES-256-GCM key. */
async function hkdf(ikm: BufferSource, info: string): Promise<CryptoKey> {
  const base = await subtle.importKey("raw", ikm, "HKDF", false, ["deriveKey"]);
  return subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: utf8.encode(info) },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/**
 * Chunk nonce, the STREAM construction `age` uses: the chunk index as 11 bytes big-endian, then 1 byte
 * that is 1 only on the last chunk. The key is random per drop, so a nonce never repeats under it. A chunk
 * opens only at its own index and only the real last chunk opens as last, so reordered, dropped or
 * cut-off chunks fail to decrypt.
 */
function chunkIv(index: number, last: boolean): Uint8Array<ArrayBuffer> {
  if (!Number.isSafeInteger(index) || index < 0) throw new RangeError("Bad chunk index");
  const iv = new Uint8Array(12);
  new DataView(iv.buffer).setBigUint64(3, BigInt(index)); // bytes 3-10; 0-2 stay 0 as index < 2^53
  iv[11] = last ? 1 : 0;
  return iv;
}

/** AES-GCM under a random 12-byte IV, as base64url(IV || ciphertext). For small values only. */
async function seal(key: CryptoKey, plain: Uint8Array): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv }, key, bytes(plain)));
  return b64u.encode(new Uint8Array([...iv, ...sealed]));
}

async function unseal(key: CryptoKey, text: string): Promise<Uint8Array<ArrayBuffer>> {
  const b = bytes(b64u.decode(text));
  return new Uint8Array(await subtle.decrypt({ name: "AES-GCM", iv: b.subarray(0, 12) }, key, b.subarray(12)));
}

/** Derives a drop's data and metadata keys once; the box then seals and opens its chunks and metadata. */
export async function openBox(fileKey: Uint8Array): Promise<Box> {
  // The key comes from a pasted link, so a cut-off link fails here with a clear message.
  if (fileKey.length !== 32) throw new Error("File key must be 32 bytes");
  const [data, meta] = await Promise.all([
    hkdf(bytes(fileKey), "taobox/data/v1"),
    hkdf(bytes(fileKey), "taobox/meta/v1"),
  ]);
  return {
    encrypt: async (index, last, plain) =>
      new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv: chunkIv(index, last) }, data, bytes(plain))),
    decrypt: async (index, last, sealed) =>
      new Uint8Array(await subtle.decrypt({ name: "AES-GCM", iv: chunkIv(index, last) }, data, bytes(sealed))),
    // Pick the fields: a File fits Meta, but JSON.stringify skips its getters.
    encryptMeta: ({ name, type, size }) => seal(meta, utf8.encode(JSON.stringify({ name, type, size }))),
    async decryptMeta(sealed) {
      const m = JSON.parse(new TextDecoder().decode(await unseal(meta, sealed)));
      // The uploader wrote this, so check its shape before the page uses it.
      if (typeof m?.name !== "string" || typeof m.type !== "string" || !Number.isSafeInteger(m.size) || m.size < 0) {
        throw new Error("Bad drop metadata");
      }
      return { name: m.name, type: m.type, size: m.size };
    },
  };
}

/**
 * What the owner's wallet signs to make the vault key. Never edit it: any change, even a space, gives every
 * owner a new vault key, and names saved under the old one can't be read.
 */
export const VAULT_MESSAGE =
  "tensorBox vault v1\n\nSigning this unlocks your list of drops in this browser. The signature never leaves this browser and moves no funds.";

/** SHA-256 of the signature bytes, then HKDF. A wallet signs a fixed message the same way each time, mostly. */
export async function vaultKeyFrom(signature: `0x${string}`): Promise<CryptoKey> {
  const hex = /^0x((?:[\da-f]{2})+)$/i.exec(signature)?.[1];
  if (!hex) throw new Error("Signature must be 0x-prefixed hex");
  const sig = new Uint8Array(hex.length / 2).map((_, i) => parseInt(hex.slice(2 * i, 2 * i + 2), 16));
  return hkdf(await subtle.digest("SHA-256", sig), "taobox/vault/v1");
}

/** Seals a file key for the owner's own drop list; the server stores it but can't open it. */
export function wrapKey(vault: CryptoKey, fileKey: Uint8Array): Promise<string> {
  return seal(vault, fileKey);
}

export function unwrapKey(vault: CryptoKey, wrapped: string): Promise<Uint8Array> {
  return unseal(vault, wrapped);
}
