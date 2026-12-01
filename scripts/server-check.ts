/**
 * Self-check for tensorBox's server logic (src/lib/server) on in-memory PGlite: sizes, chunk counts, signed
 * chunk lengths and the wallet quota (parallel creates too); owner-only changes; what the public can see;
 * the download counter under parallel calls; the expiry sweep; single-use nonces; the session cookie.
 * Run: node scripts/server-check.ts
 * CHECK_DATABASE_URL=postgres://... runs it on a real, empty Postgres instead (never a live database),
 * where the parallel calls really run at once.
 */
import assert from "node:assert/strict";
// @ts-expect-error -- Node's type stripping needs the .ts extension; the shared tsconfig doesn't allow it
import { openDb } from "../src/lib/server/db.ts";
// @ts-expect-error -- as above
import { chunkLengths, countDownload, createDrop, deleteDrop, listMine, markDone, publicDrop, report, sweepable } from "../src/lib/server/drops.ts";
// @ts-expect-error -- as above
import { burnNonce, newNonce, sessionAddress, sessionCookie } from "../src/lib/server/session.ts";

process.env.SESSION_SECRET = "server-check-secret-of-at-least-32-bytes";
const d = await openDb({ DATABASE_URL: process.env.CHECK_DATABASE_URL, TAOBOX_DB_PATH: "memory://" });
const MiB = 1024 ** 2;
const GiB = 1024 ** 3;
const MIN = 60_000;
const DAY = 86_400_000;
const t0 = Date.now();
const wallet = (): `0x${string}` => `0x${Buffer.from(crypto.getRandomValues(new Uint8Array(20))).toString("hex")}`;
const [alice, bob] = [wallet(), wallet()];
const body = (o: object = {}) => ({ size: 1, chunkCount: 1, expiresInDays: 7, maxDownloads: null, meta: "c2VhbGVk", ownerKey: null, ...o });
const make = async (owner: string, o: object = {}, now = t0): Promise<string> => {
  const r = await createDrop(d, owner, body(o), now);
  assert.ok("id" in r, JSON.stringify(r));
  return r.id;
};
const refused = async (owner: string, o: object) => assert.ok("error" in (await createDrop(d, owner, body(o), t0)), JSON.stringify(o));
const live = async (owner: string, o: object = {}) => {
  const id = await make(owner, o);
  assert.notEqual(await markDone(d, owner, id, t0), null);
  return id;
};

// Sizes and chunk counts: at most 2 GiB; chunkCount = max(1, ceil(size / 8 MiB)).
await refused(alice, { size: 2 * GiB + 1, chunkCount: 257 });
await refused(alice, { size: -1 });
await refused(alice, { size: 8 * MiB + 1, chunkCount: 1 });
await refused(alice, { size: 8 * MiB, chunkCount: 2 });
await refused(alice, { size: 0, chunkCount: 0 });
await refused(alice, { expiresInDays: 2 });
await refused(alice, { maxDownloads: 0 });
await refused(alice, { maxDownloads: 1001 });
await refused(alice, { meta: "" });
await refused(alice, { ownerKey: "not base64url!" });
await make(alice, { size: 0, chunkCount: 1 });
await make(alice, { size: 8 * MiB + 1, chunkCount: 2, maxDownloads: 1000 });
await make(alice, { size: 2 * GiB, chunkCount: 256 });

// Each upload URL signs its chunk's ciphertext length: plaintext plus the 16-byte tag.
const C = 8 * MiB;
assert.deepEqual(chunkLengths(0), [16], "an empty file is one empty chunk");
assert.deepEqual(chunkLengths(2 * C), [C + 16, C + 16], "an exact multiple has no partial chunk");
assert.deepEqual(chunkLengths(2 * C + 5), [C + 16, C + 16, 21], "a partial last chunk");
const created = await createDrop(d, alice, body({ size: C + 5, chunkCount: 2 }), t0);
assert.deepEqual("lengths" in created && created.lengths, [C + 16, 21]);

// Quota: 5 GiB of live drops per wallet; deleted, expired and used-up drops free their space.
const big = { size: 2 * GiB, chunkCount: 256 };
const one = { size: GiB, chunkCount: 128 };
const b1 = await make(bob, big);
await make(bob, big);
await refused(bob, big);
await make(bob, { ...one, expiresInDays: 1 });
await refused(bob, {});
assert.equal((await listMine(d, bob, t0)).usedBytes, 5 * GiB);
assert.equal(await deleteDrop(d, b1, bob, false, t0), true);
await make(bob, big);
await refused(bob, one);
const newest = await make(bob, one, t0 + DAY); // the 1-day drop has expired by then
const mine = await listMine(d, bob, t0 + DAY);
assert.equal(mine.usedBytes, 5 * GiB);
assert.equal(mine.drops.length, 4, "the deleted drop isn't listed");
assert.equal(mine.drops[0].id, newest, "newest first");
// A per-wallet lock: of parallel creates that each fit alone, only as many as fit together get in.
const dave = wallet();
await make(dave, big);
await make(dave, big);
await Promise.all([1, 2, 3].map(() => d.query("SELECT 1"))); // on Postgres, open the pool's 3 connections first
const raced = await Promise.all(Array.from({ length: 12 }, () => createDrop(d, dave, body(one), t0)));
assert.equal(raced.filter((r) => "id" in r).length, 1, "parallel creates passed the quota together");
assert.equal((await listMine(d, dave, t0)).usedBytes, 5 * GiB);

// Only the owner marks done and deletes; an admin may delete any drop.
const a1 = await make(alice, { maxDownloads: 2 });
assert.equal(await publicDrop(d, a1, t0), null, "not ready: hidden");
assert.equal(await countDownload(d, a1, t0), null, "not ready: no downloads");
assert.equal(await markDone(d, bob, a1, t0), null);
assert.equal(await markDone(d, alice, a1, t0), t0 + 7 * DAY);
assert.equal((await publicDrop(d, a1, t0))?.downloadsLeft, 2);
assert.equal(await deleteDrop(d, a1, bob, false, t0), false);
const a2 = await live(alice);
assert.equal(await deleteDrop(d, a2, bob, true, t0), true, "admin");
assert.equal(await publicDrop(d, a2, t0), null, "deleted: hidden");
assert.equal(await deleteDrop(d, a2, alice, false, t0), false, "already deleted");
const a3 = await live(alice, { expiresInDays: 1 });
assert.equal((await publicDrop(d, a3, t0 + DAY - 1))?.id, a3);
assert.equal(await publicDrop(d, a3, t0 + DAY), null, "expired: hidden");
assert.equal(await countDownload(d, a3, t0 + DAY), null, "expired: no downloads");
assert.equal(await markDone(d, alice, a3, t0 + DAY), null, "expired: can't go live");
assert.equal(await report(d, a1, "spam", t0), true);
assert.equal(await report(d, "no-such-drop", "spam", t0), false);

// The download counter stops at the max, even when called in parallel; a used-up drop is hidden.
const counted = await Promise.all(Array.from({ length: 10 }, () => countDownload(d, a1, t0)));
assert.equal(counted.filter((n) => n === 1).length, 2, JSON.stringify(counted));
assert.equal(await publicDrop(d, a1, t0), null, "used up: hidden");
const a4 = await live(alice);
assert.equal((await Promise.all(Array.from({ length: 5 }, () => countDownload(d, a4, t0)))).every((n) => n === 1), true, "no limit");
assert.equal((await publicDrop(d, a4, t0))?.downloadsLeft, null);

// The sweep: deleted now; used up or expired over 20 minutes ago; unfinished after a day. Never live ones.
const carol = wallet();
const s = {
  deleted: await live(carol),
  usedUp: await live(carol, { maxDownloads: 1 }),
  expired: await live(carol, { expiresInDays: 1 }),
  unfinished: await make(carol),
  live: await live(carol),
};
await deleteDrop(d, s.deleted, carol, false, t0);
assert.equal(await countDownload(d, s.usedUp, t0), 1);
assert.equal((await listMine(d, carol, t0)).usedBytes, 3, "deleted and used-up drops free their space");
const swept = async (now: number) => {
  const ids = new Set((await sweepable(d, now)).map((r) => r.id));
  return Object.entries(s).filter(([, id]) => ids.has(id)).map(([name]) => name).join(" ");
};
assert.equal(await swept(t0 + 10 * MIN), "deleted");
assert.equal(await swept(t0 + 21 * MIN), "deleted usedUp");
assert.equal(await swept(t0 + DAY - MIN), "deleted usedUp");
assert.equal(await swept(t0 + DAY + MIN), "deleted usedUp unfinished");
assert.equal(await swept(t0 + DAY + 21 * MIN), "deleted usedUp expired unfinished");
assert.equal((await sweepable(d, t0)).find((r) => r.id === s.deleted)?.chunkCount, 1);

// Nonces: good once, and only for 10 minutes.
const n1 = await newNonce(d, t0);
assert.equal(await burnNonce(d, n1, t0), true);
assert.equal(await burnNonce(d, n1, t0), false);
const n2 = await newNonce(d, t0);
assert.equal(await burnNonce(d, n2, t0 + 10 * MIN), false);
assert.equal(await burnNonce(d, "never-issued", t0), false);

// Session cookie: genuine and unexpired only.
const withCookie = (c: string) => new Request("http://localhost/", { headers: { cookie: `other=1; ${c}` } });
const cookie = sessionCookie(alice, t0).split(";")[0];
assert.equal(sessionAddress(withCookie(cookie), t0), alice);
assert.equal(sessionAddress(withCookie(cookie), t0 + 7 * DAY), null, "expired");
assert.equal(sessionAddress(withCookie(cookie.replace(alice, bob)), t0), null, "another wallet");
assert.equal(sessionAddress(withCookie(cookie.slice(0, -1) + (cookie.endsWith("A") ? "B" : "A")), t0), null, "forged");

console.log("server-check: ok");
process.exit(0); // PGlite keeps a 10 s timer (and a Postgres pool its idle connections) alive otherwise
