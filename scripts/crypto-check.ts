// Self-check for src/lib/crypto.ts. Run: node scripts/crypto-check.ts
import assert from "node:assert/strict";
// @ts-expect-error -- plain Node needs the .ts extension, which this tsconfig doesn't allow
import * as C from "../src/lib/crypto.ts";

const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n));

const key = C.newFileKey();
assert.equal(key.length, 32);
assert.notDeepEqual(C.newFileKey(), key);
await assert.rejects(C.openBox(key.subarray(1)), "short file key");

// Three chunks: a full one, a 1-byte one and an empty last one.
const box = await C.openBox(key);
const plain = [rand(1000), rand(1), rand(0)];
const sealed = await Promise.all(plain.map((p, i) => box.encrypt(i, i === 2, p)));
for (const [i, s] of sealed.entries()) {
  assert.equal(s.length, plain[i].length + C.TAG_BYTES);
  assert.deepEqual(await box.decrypt(i, i === 2, s), plain[i]);
}
await assert.rejects((await C.openBox(C.newFileKey())).decrypt(0, false, sealed[0]), "wrong key");
const flipped = sealed[0].slice();
flipped[500] ^= 1;
await assert.rejects(box.decrypt(0, false, flipped), "flipped byte");
await assert.rejects(box.decrypt(1, false, sealed[0]), "swapped chunks");
await assert.rejects(box.decrypt(1, true, sealed[1]), "middle chunk as last");

const meta = { name: "report.pdf", type: "application/pdf", size: 1234 };
assert.deepEqual(await box.decryptMeta(await box.encryptMeta(meta)), meta);
const file = new File(["hi"], "a.txt", { type: "text/plain" });
assert.deepEqual(await box.decryptMeta(await box.encryptMeta(file)), { name: "a.txt", type: "text/plain", size: 2 });
await assert.rejects(box.decryptMeta(await box.encryptMeta({ ...meta, size: -1 })), "bad meta shape");
await assert.rejects(box.decryptMeta(C.b64u.encode(rand(40))), "garbage meta");

for (const n of [0, 1, 2, 3, 32, 100]) {
  const b = rand(n);
  const s = C.b64u.encode(b);
  assert.match(s, /^[\w-]*$/);
  assert.deepEqual(C.b64u.decode(s), b);
}
assert.throws(() => C.b64u.decode("@@"));

const sig = `0x${"ab".repeat(65)}` as const;
const vault = await C.vaultKeyFrom(sig);
assert.equal(vault.extractable, false);
const wrapped = await C.wrapKey(vault, key);
assert.deepEqual(await C.unwrapKey(await C.vaultKeyFrom(sig), wrapped), key);
await assert.rejects(C.unwrapKey(await C.vaultKeyFrom(`0x${"cd".repeat(65)}`), wrapped), "other signature");

console.log("crypto-check: ok");
