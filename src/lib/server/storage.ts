/**
 * Drop chunks on S3-compatible storage (Hippius in production), path-style at
 * `${S3_ENDPOINT}/${S3_BUCKET}/drops/<id>/<i>`. Browsers get pre-signed URLs that sign only what they
 * send on their own (host, and a PUT's Content-Length), so they add no headers; the credentials never
 * leave the server.
 * Pure on purpose (aws4fetch only), so scripts run it under plain Node.
 */
import { AwsClient } from "aws4fetch";

export function storageConfigured(): boolean {
  return ["S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"]
    .every(name => Boolean(process.env[name]?.trim()));
}

function s3() {
  const { S3_ENDPOINT, S3_BUCKET, S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = process.env;
  if (!S3_ENDPOINT || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY)
    throw new Error("Set S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY.");
  const client = new AwsClient({ accessKeyId: S3_ACCESS_KEY_ID, secretAccessKey: S3_SECRET_ACCESS_KEY, service: "s3", region: S3_REGION || "us-east-1", retries: 2 });
  const url = (id: string, i: number) => `${S3_ENDPOINT.replace(/\/+$/, "")}/${S3_BUCKET}/drops/${id}/${i}`;
  return { client, url };
}

/** Signs `host`, plus `content-length` when a chunk's length is given. */
async function presign(method: "PUT" | "GET", id: string, lengths: (number | null)[], seconds: number): Promise<string[]> {
  const { client, url } = s3();
  const sign = async (length: number | null, i: number) =>
    (
      await client.sign(`${url(id, i)}?X-Amz-Expires=${seconds}`, {
        method,
        headers: length === null ? {} : { "content-length": String(length) },
        aws: { signQuery: true, allHeaders: true },
      })
    ).url;
  return Promise.all(lengths.map(sign));
}

/**
 * One pre-signed PUT URL per chunk, in order, valid for 1 hour. Each signs its chunk's exact ciphertext
 * length, so storage refuses a body of any other size; browsers send Content-Length on their own.
 */
export const uploadUrls = (id: string, lengths: number[]) => presign("PUT", id, lengths, 3600);

/** One pre-signed GET URL per chunk, in order, valid for 15 minutes. */
export const downloadUrls = (id: string, count: number) => presign("GET", id, Array<null>(count).fill(null), 900);

/** Deletes a drop's chunks, 16 at a time: true once every one is gone (a missing one counts as gone). */
export async function deleteObjects(id: string, count: number): Promise<boolean> {
  const { client, url } = s3();
  let ok = true;
  for (let i = 0; i < count; i += 16) {
    const batch = Array.from({ length: Math.min(16, count - i) }, (_, j) =>
      client.fetch(url(id, i + j), { method: "DELETE" }).then((r) => r.ok || r.status === 404, () => false),
    );
    if (!(await Promise.all(batch)).every(Boolean)) ok = false;
  }
  return ok;
}
