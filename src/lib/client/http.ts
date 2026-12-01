/** Talking to tensorBox's API (JSON, same origin) and to storage (raw bytes, pre-signed URLs). */

export class RequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** Calls an API route. Throws RequestError carrying the server's `{ error }` text, which is safe to show. */
export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    cache: "no-store",
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new RequestError(data?.error ?? `The server answered ${res.status}. Try again.`, res.status);
  return data as T;
}

/**
 * PUTs `body` to (or, with no body, GETs from) a pre-signed storage URL, reporting bytes moved so far.
 * XHR rather than fetch because only XHR reports upload progress. No custom headers, by contract.
 */
export function transfer(
  url: string,
  body: Uint8Array<ArrayBuffer> | null,
  onBytes: (moved: number) => void,
): Promise<Uint8Array<ArrayBuffer>> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(body ? "PUT" : "GET", url);
    xhr.responseType = "arraybuffer";
    (body ? xhr.upload : xhr).onprogress = (e) => onBytes(e.loaded);
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve(new Uint8Array(xhr.response as ArrayBuffer))
        : reject(new Error(`Storage answered ${xhr.status}. Try again.`));
    xhr.onerror = () => reject(new Error("Couldn't reach storage. Check your connection and try again."));
    xhr.send(body);
  });
}

/** Plain words for anything thrown, including wallet errors, which are often plain objects. */
export function messageOf(e: unknown): string {
  const { code, message } = (e ?? {}) as { code?: unknown; message?: unknown };
  if (code === 4001) return "You declined the request in your wallet.";
  return typeof message === "string" && message ? message : "Something went wrong. Try again.";
}
