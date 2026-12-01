/**
 * End to end over HTTP, against a running tensorBox and its storage: a throwaway wallet signs in, drops a
 * two-chunk file, then a stranger (no cookie) fetches and decrypts it, and the bytes must match. Also checks
 * the stranger can't list or delete, and a deleted drop is gone.
 * Run: node scripts/e2e-check.ts [siteUrl] [--keep]   (default http://localhost:3200; needs `docker compose up -d`)
 * --keep leaves the drop live and prints its link, to try the download page in a browser.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { createSiweMessage } from "viem/siwe";
// @ts-expect-error -- Node's type stripping needs the .ts extension; the shared tsconfig doesn't allow it
import { b64u, newFileKey, openBox } from "../src/lib/crypto.ts";
// @ts-expect-error -- as above
import { LIMITS } from "../src/lib/api.ts";

const args = process.argv.slice(2);
const keep = args.includes("--keep");
const site = new URL(args.find((a) => !a.startsWith("--")) ?? "http://localhost:3200");
const wallet = privateKeyToAccount(generatePrivateKey());

/** A request as the site's own page would send it; `cookie` makes it the signed-in owner. */
async function call(path: string, init: { method?: string; body?: unknown; cookie?: string } = {}) {
  const res = await fetch(new URL(path, site), {
    method: init.method ?? (init.body === undefined ? "GET" : "POST"),
    headers: {
      origin: site.origin,
      ...(init.cookie ? { cookie: init.cookie } : {}),
      ...(init.body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null, headers: res.headers };
}

// Sign in with Ethereum, the way the page does.
const { json: n } = await call("/api/auth/nonce");
const message = createSiweMessage({
  domain: site.host,
  address: wallet.address,
  statement: "tensorBox end-to-end check.",
  uri: site.origin,
  version: "1",
  chainId: 99901,
  nonce: n.nonce,
  issuedAt: new Date(),
});
const verified = await call("/api/auth/verify", { body: { message, signature: await wallet.signMessage({ message }) } });
assert.equal(verified.status, 200, JSON.stringify(verified.json));
const cookie = verified.headers.get("set-cookie")!.split(";")[0];
assert.equal((await call("/api/auth/me", { cookie })).json.address, wallet.address.toLowerCase());

// A file one chunk and a bit long, so it has a full chunk and a partial last one.
const plain = new Uint8Array(randomBytes(LIMITS.chunkBytes + 1234));
const fileKey = newFileKey();
const box = await openBox(fileKey);
const chunkCount = Math.max(1, Math.ceil(plain.length / LIMITS.chunkBytes));
const created = await call("/api/drops", {
  cookie,
  body: { size: plain.length, chunkCount, expiresInDays: 1, maxDownloads: 2, meta: await box.encryptMeta({ name: "e2e.bin", type: "application/octet-stream", size: plain.length }), ownerKey: null },
});
assert.equal(created.status, 200, JSON.stringify(created.json));
const { id, uploadUrls } = created.json as { id: string; uploadUrls: string[] };
assert.equal(uploadUrls.length, chunkCount);

// Upload the ciphertext straight to storage, with no headers, as the browser does.
for (let i = 0; i < chunkCount; i++) {
  const last = i === chunkCount - 1;
  const sealed = await box.encrypt(i, last, plain.subarray(i * LIMITS.chunkBytes, (i + 1) * LIMITS.chunkBytes));
  const put = await fetch(uploadUrls[i], { method: "PUT", body: sealed });
  assert.ok(put.ok, `chunk ${i} PUT ${put.status}`);
}
assert.equal((await call(`/api/drops/${id}`)).status, 404, "not live before done");
assert.equal((await call(`/api/drops/${id}/done`, { method: "POST", cookie })).status, 200);

// A stranger with only the link.
const link = `${site.origin}/d/${id}#${b64u.encode(fileKey)}`;
const pub = await call(`/api/drops/${id}`);
assert.equal(pub.status, 200);
const theirBox = await openBox(b64u.decode(new URL(link).hash.slice(1)));
assert.equal((await theirBox.decryptMeta(pub.json.meta)).name, "e2e.bin");
const dl = await call(`/api/drops/${id}/download`, { method: "POST" });
assert.equal(dl.status, 200, JSON.stringify(dl.json));
const parts: Uint8Array[] = [];
for (let i = 0; i < dl.json.urls.length; i++) {
  const res = await fetch(dl.json.urls[i]);
  assert.ok(res.ok, `chunk ${i} GET ${res.status}`);
  parts.push(await theirBox.decrypt(i, i === dl.json.urls.length - 1, new Uint8Array(await res.arrayBuffer())));
}
assert.deepEqual(Buffer.concat(parts), Buffer.from(plain), "the bytes that come back are the bytes that went in");

if (keep) {
  console.log(`e2e-check: ok, drop kept: ${link}`);
  process.exit(0);
}

// Strangers can't list or delete; the owner can, and then it's gone.
assert.equal((await call("/api/drops")).status, 401);
assert.equal((await call(`/api/drops/${id}`, { method: "DELETE" })).status, 401);
const mine = await call("/api/drops", { cookie });
assert.ok(mine.json.drops.some((d: { id: string }) => d.id === id));
assert.equal((await call(`/api/drops/${id}`, { method: "DELETE", cookie })).status, 200);
assert.equal((await call(`/api/drops/${id}`)).status, 404, "a deleted drop is gone");

console.log(`e2e-check: ok (${site.origin}, ${plain.length} bytes in ${chunkCount} chunks)`);
