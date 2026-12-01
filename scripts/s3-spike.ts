/**
 * Proves the storage path tensorBox's browsers take, using the server's own signer (src/lib/server/storage.ts)
 * and the S3_* settings from .env.local or the environment: a pre-signed PUT with no extra headers whose
 * signed length refuses a longer body, a pre-signed GET of the same bytes, CORS for the site's origin
 * (NEXT_PUBLIC_SITE_URL, default http://localhost:3000), and DELETE.
 * Run: node scripts/s3-spike.ts (locally, after docker compose up -d).
 * To try Hippius, change only the S3_* values.
 */
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
// @ts-expect-error -- Node's type stripping needs the .ts extension; the shared tsconfig doesn't allow it
import { deleteObjects, downloadUrls, uploadUrls } from "../src/lib/server/storage.ts";

const envFile = new URL("../.env.local", import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile); // what's already in the environment wins

const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").origin;
const id = `spike-${randomBytes(8).toString("hex")}`;
const sent = randomBytes(8 * 1024 ** 2 + 16); // one full encrypted chunk
const allows = (res: Response) => [origin, "*"].includes(res.headers.get("access-control-allow-origin") ?? "");
let failed = 0;

async function step(name: string, run: () => Promise<true | string>) {
  const result = await run().catch((e: unknown) => (e instanceof Error ? e.message : String(e)));
  if (result !== true) failed++;
  console.log(result === true ? `pass  ${name}` : `FAIL  ${name}: ${result}`);
}

console.log(`${process.env.S3_ENDPOINT}/${process.env.S3_BUCKET}/drops/${id}/0`);
const [putUrl] = await uploadUrls(id, [sent.length]);
const [getUrl] = await downloadUrls(id, 1);

await step("pre-signed PUT of the signed length from fetch, no extra headers", async () => {
  const res = await fetch(putUrl, { method: "PUT", body: sent });
  return res.ok || `HTTP ${res.status} ${await res.text()}`;
});

await step("a PUT one byte longer than the signed length is refused", async () => {
  const res = await fetch(putUrl, { method: "PUT", body: Buffer.concat([sent, Buffer.of(0)]) });
  return (res.status >= 400 && res.status < 500) || `HTTP ${res.status}: the longer body was accepted`;
});

await step("pre-signed GET returns the first PUT's bytes, readable from the site", async () => {
  const res = await fetch(getUrl, { headers: { Origin: origin } });
  if (!res.ok) return `HTTP ${res.status} ${await res.text()}`;
  const got = Buffer.from(await res.arrayBuffer());
  if (!got.equals(sent)) return `got ${got.length} bytes back, not the ${sent.length} sent`;
  return allows(res) || `no Access-Control-Allow-Origin for ${origin} on the GET`;
});

await step(`CORS preflight for a PUT from ${origin}`, async () => {
  const res = await fetch(putUrl, { method: "OPTIONS", headers: { Origin: origin, "Access-Control-Request-Method": "PUT" } });
  return (res.ok && allows(res)) || `HTTP ${res.status}, Access-Control-Allow-Origin: ${res.headers.get("access-control-allow-origin")}`;
});

await step("DELETE removes the object", async () => {
  if (!(await deleteObjects(id, 1))) return "the DELETE failed";
  const res = await fetch(getUrl);
  return res.status === 404 || `a GET after the DELETE answered HTTP ${res.status}`;
});

console.log(failed ? `s3-spike: ${failed} failed` : "s3-spike: ok");
process.exitCode = failed ? 1 : 0;
