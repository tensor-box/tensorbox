"use client";

import { Download, Flag } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { Header } from "@/components/Header";
import { Seal } from "@/components/Seal";
import { Decrypt } from "@/components/fx/Decrypt";
import { KineticField } from "@/components/fx/KineticField";
import { primary, secondary } from "@/components/ui";
import type { PublicDrop, ReportRequest } from "@/lib/api";
import { IN_MEMORY_MAX, canStream, saveDrop } from "@/lib/client/download";
import { bytes, when } from "@/lib/client/format";
import { RequestError, api, messageOf } from "@/lib/client/http";
import { b64u, openBox, type Box, type Meta } from "@/lib/crypto";

type Found = { drop: PublicDrop; box: Box; meta: Meta; stream: boolean };
type Result = Found | "gone" | "mismatch" | { error: string };

const subscribeHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

/** The file key from the link's `#`, or null when it's missing or malformed. */
function keyFrom(hash: string): Uint8Array | null {
  try {
    const key = b64u.decode(hash);
    return key.length === 32 ? key : null;
  } catch {
    return null;
  }
}

async function find(id: string, key: Uint8Array): Promise<Result> {
  let drop: PublicDrop;
  try {
    drop = await api<PublicDrop>(`/api/drops/${encodeURIComponent(id)}`);
  } catch (e) {
    return e instanceof RequestError && e.status === 404 ? "gone" : { error: messageOf(e) };
  }
  try {
    const box = await openBox(key);
    return { drop, box, meta: await box.decryptMeta(drop.meta), stream: canStream() };
  } catch {
    return "mismatch";
  }
}

export default function DownloadPage() {
  const { id } = useParams<{ id: string }>();
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => null);
  const [found, setFound] = useState<{ link: string; result: Result } | null>(null);
  const link = `${id}#${hash}`;

  useEffect(() => {
    const key = hash === null ? null : keyFrom(hash);
    if (!key) return;
    let live = true;
    find(id, key).then((result) => {
      if (live) setFound({ link: `${id}#${hash}`, result });
    });
    return () => {
      live = false;
    };
  }, [id, hash]);

  const result = found?.link === link ? found.result : null;
  return (
    <>
      <Header />
      {hash !== null && !keyFrom(hash) ? (
        <Message title="This link is missing its key.">
          The key is the part after the # at the end of the link. Without it the file can&rsquo;t be opened, and
          tensorBox doesn&rsquo;t have a copy. Ask the sender for the whole link.
        </Message>
      ) : !result ? (
        <p className="mx-auto max-w-7xl px-4 py-24 text-ink-3 sm:px-6 lg:px-10">Opening the drop…</p>
      ) : result === "gone" ? (
        <Message title="This drop is gone.">
          It expired, its owner deleted it, or it ran out of downloads. Ask the sender to make a new one.
        </Message>
      ) : result === "mismatch" ? (
        <Message title="This link's key doesn't match this file.">
          Part of the link may be missing or changed. Copy the whole link again, or ask the sender for it.
        </Message>
      ) : "error" in result ? (
        <Message title="Couldn't open this drop.">{result.error} Reload the page to try again.</Message>
      ) : (
        <Ready found={result} />
      )}
    </>
  );
}

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-10">
      <h1 className="max-w-4xl font-display text-[clamp(2.5rem,7vw,4.75rem)] leading-[1.02] tracking-[-0.02em]">
        {title}
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-2">{children}</p>
      <Link href="/" className={`${secondary} mt-10`}>
        Make your own drop
      </Link>
    </main>
  );
}

function Ready({ found: { drop, box, meta, stream } }: { found: Found }) {
  const [phase, setPhase] = useState<"ready" | "saving" | "saved">("ready");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [used, setUsed] = useState(0);
  const left = drop.downloadsLeft === null ? null : drop.downloadsLeft - used;
  const tooBig = !stream && drop.size > IN_MEMORY_MAX;
  const percent = Math.floor(progress * 100);

  async function download() {
    setError(null);
    setProgress(0);
    setPhase("saving");
    try {
      await saveDrop(drop, box, meta.name, setProgress);
      setUsed((n) => n + 1);
      setPhase("saved");
    } catch (e) {
      setPhase("ready");
      // Closing the save picker isn't an error.
      if ((e as { name?: unknown })?.name !== "AbortError") setError(messageOf(e));
    }
  }

  return (
    <main className="relative isolate">
      <KineticField className="-z-10" />
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center lg:gap-14 lg:px-10 lg:py-20">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(3rem,7vw,5.5rem)] leading-[0.95] tracking-[-0.02em]">
            Someone sent you a <span className="text-wax italic">file</span>.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-2">
            It was encrypted before upload, and it&rsquo;s decrypted here, in your browser. tensorBox never sees the file
            or its name.
          </p>

          <div className="lift paper-shadow mt-8 rounded-[14px] border border-line bg-paper-2 p-5 sm:p-7">
            <p className="font-display text-[28px] leading-tight [overflow-wrap:anywhere] sm:text-[32px]">
              <Decrypt text={meta.name} />
            </p>
            <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-ink-3">Size</dt>
                <dd className="mt-1 font-mono">{bytes(drop.size)}</dd>
              </div>
              <div>
                <dt className="text-ink-3">Expires</dt>
                <dd className="mt-1 font-mono">{when(drop.expiresAt)}</dd>
              </div>
              <div>
                <dt className="text-ink-3">Downloads left</dt>
                <dd className="mt-1 font-mono">{left === null ? "No limit" : left}</dd>
              </div>
            </dl>

            {phase === "saving" && (
              <div className="mt-6">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <p className="text-ink-2">Downloading and decrypting</p>
                  <p className="tnum font-mono text-post">{percent}%</p>
                </div>
                <div
                  role="progressbar"
                  aria-label="Download progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                  className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-paper-3"
                >
                  <div className="stripes h-full rounded-full" style={{ width: `${percent}%` }} />
                </div>
              </div>
            )}
            {phase === "saved" && (
              <p className="mt-6 text-sm text-ok">
                {stream ? "Saved where you chose. It's decrypted and checked." : "Saved to your downloads. It's decrypted and checked."}
              </p>
            )}
            {tooBig && (
              <p className="mt-6 text-sm leading-relaxed text-ink-2">
                This file is over 1 GB, too big for this browser to hold. Open the link in Chrome or Edge on a computer:
                they save straight to disk.
              </p>
            )}
            {error && (
              <p role="alert" className="mt-6 text-sm text-danger">
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={download}
              disabled={phase === "saving" || tooBig || left === 0}
              className={`${primary} mt-6 w-full py-4 text-base sm:w-auto sm:px-10`}
            >
              <Download className="size-5" aria-hidden />
              {phase === "saved" ? "Download again" : "Download"}
            </button>
            {left !== null && left > 0 && <p className="mt-3 text-xs text-ink-3">Each download counts toward the limit.</p>}
            {left === 0 && <p className="mt-3 text-sm text-ink-2">That was the last download, so the drop is now deleted.</p>}
          </div>

          <Report id={drop.id} />
        </div>

        <div className={`airmail paper-shadow min-w-0 ${phase === "saving" ? "airmail-march" : ""}`}>
          <div className="relative aspect-[4/3] overflow-hidden rounded-[9px] bg-paper-2 [background-image:radial-gradient(var(--color-line)_1px,transparent_1px)] [background-size:18px_18px]">
            <Seal
              reverse
              state={phase === "ready" ? "ready" : phase === "saving" ? "moving" : "done"}
              progress={progress}
              className="absolute inset-0 size-full"
            />
          </div>
        </div>
      </div>
    </main>
  );
}

function Report({ id }: { id: string }) {
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function send(e: FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setError(null);
    try {
      const body: ReportRequest = { reason: reason.trim() };
      await api(`/api/drops/${encodeURIComponent(id)}/report`, "POST", body);
      setStatus("sent");
    } catch (err) {
      setStatus("idle");
      setError(messageOf(err));
    }
  }

  return (
    <details className="mt-6">
      <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-lg text-sm text-ink-3 transition-colors hover:text-ink-2 [&::-webkit-details-marker]:hidden">
        <Flag className="size-4" aria-hidden />
        Report this drop
      </summary>
      {status === "sent" ? (
        <p className="mt-4 text-sm text-ink-2">Thanks. Your report is in.</p>
      ) : (
        <form onSubmit={send} className="mt-4 max-w-xl space-y-3">
          <label htmlFor="reason" className="block text-sm text-ink-2">
            What&rsquo;s wrong with it? Admins can&rsquo;t open the file, so describe what&rsquo;s in it.
          </label>
          <textarea
            id="reason"
            required
            maxLength={500}
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="block w-full rounded-lg border-[1.5px] border-line-bright bg-paper px-4 py-3 text-sm text-ink placeholder:text-ink-3 focus:border-post"
            placeholder="For example: malware, or someone's private photos"
          />
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <button type="submit" disabled={status === "sending" || !reason.trim()} className={secondary}>
            {status === "sending" ? "Sending" : "Send report"}
          </button>
        </form>
      )}
    </details>
  );
}
