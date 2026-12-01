"use client";

import { FileText, KeyRound, Lock, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LIMITS, type ExpiryDays } from "@/lib/api";
import { bytes, when } from "@/lib/client/format";
import { messageOf } from "@/lib/client/http";
import { uploadDrop, type Sealed } from "@/lib/client/upload";
import { signIn, unlockVault, useWallet } from "@/lib/client/wallet";
import { CopyButton } from "./CopyButton";
import { Decrypt } from "./fx/Decrypt";
import { ripple } from "./fx/KineticField";
import { Logo } from "./Header";
import { Seal } from "./Seal";
import { primary, secondary } from "./ui";

type Step =
  | { kind: "empty" }
  | { kind: "ready"; file: File }
  | { kind: "sending"; file: File; progress: number }
  | { kind: "sealed"; file: File; drop: Sealed };

const SEAL_STATE = { empty: "idle", ready: "ready", sending: "moving", sealed: "done" } as const;

export function DropZone() {
  const { ready, address, vault } = useWallet();
  const picker = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>({ kind: "empty" });
  const [days, setDays] = useState<ExpiryDays>(7);
  const [limit, setLimit] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false); // on the wallet
  const [over, setOver] = useState(false);
  const sending = step.kind === "sending";
  // While sending, and while the new link is on screen (it may be the only copy), a dropped file waits.
  const locked = sending || step.kind === "sealed";

  // Leaving mid-upload loses the drop, so the browser asks first.
  useEffect(() => {
    if (!sending) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [sending]);

  function pick(file: File | undefined) {
    if (!file || locked) return;
    if (file.size > LIMITS.maxDropBytes) {
      setError(`This file is ${bytes(file.size)}. A drop holds up to 2 GB.`);
      return;
    }
    setError(null);
    setStep({ kind: "ready", file });
  }

  async function signInFirst() {
    setError(null);
    setWaiting(true);
    try {
      await signIn();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setWaiting(false);
    }
  }

  async function send(file: File, unlockFirst: boolean) {
    const maxDownloads = limit.trim() === "" ? null : Number(limit);
    if (maxDownloads !== null && !(Number.isInteger(maxDownloads) && maxDownloads >= 1 && maxDownloads <= LIMITS.maxDownloadsCap)) {
      setError(`Set the download limit to a whole number from 1 to ${LIMITS.maxDownloadsCap}, or leave it empty for no limit.`);
      return;
    }
    setError(null);
    try {
      if (unlockFirst) {
        setWaiting(true);
        await unlockVault();
        setWaiting(false);
      }
      setStep({ kind: "sending", file, progress: 0 });
      const drop = await uploadDrop(file, { expiresInDays: days, maxDownloads }, (progress) =>
        setStep({ kind: "sending", file, progress }),
      );
      setStep({ kind: "sealed", file, drop });
    } catch (e) {
      setWaiting(false);
      setError(messageOf(e));
      setStep({ kind: "ready", file });
    }
  }

  const progress = step.kind === "sending" ? step.progress : step.kind === "sealed" ? 1 : 0;
  const percent = Math.floor(progress * 100);
  // The link's key part (after #) is shown in wax and decrypts on screen.
  const [base, key] = step.kind === "sealed" ? step.drop.link.split("#") : ["", ""];

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!locked) setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        pick(e.dataTransfer.files[0]);
      }}
      className={`airmail paper-shadow min-w-0 text-left transition-[translate] motion-reduce:transition-none ${sending ? "airmail-march" : ""} ${
        over ? "-translate-y-1 outline-2 outline-offset-4 outline-wax outline-dashed" : ""
      }`}
    >
      <div className="grid overflow-hidden rounded-[9px] bg-paper-2 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="relative min-h-[240px] border-b-[1.5px] border-dashed border-line [background-image:radial-gradient(var(--color-line)_1px,transparent_1px)] [background-size:18px_18px] sm:min-h-[300px] lg:border-r-[1.5px] lg:border-b-0">
          <Seal state={SEAL_STATE[step.kind]} progress={progress} onLock={ripple} className="absolute inset-0 size-full" />
        </div>

        <div className="flex min-w-0 flex-col justify-center gap-5 p-5 sm:p-8 lg:p-10">
          {step.kind === "empty" && (
            <>
              <h2 className="font-display text-[clamp(2rem,3.4vw,2.875rem)] leading-[1.02] tracking-[-0.01em]">
                Drop a file into the envelope
              </h2>
              <p className="-mt-1 text-ink-2">Up to 2 GB. It&rsquo;s encrypted before it leaves this tab.</p>
              <div>
                <button type="button" onClick={() => picker.current?.click()} className={primary}>
                  <Upload className="size-[18px]" aria-hidden />
                  Choose a file
                </button>
              </div>
              <p className="flex items-center gap-2 font-mono text-xs text-ink-3">
                <Lock className="size-3.5" aria-hidden />
                Only ciphertext leaves your device
              </p>
              {error && (
                <p role="alert" className="text-sm text-danger">
                  {error}
                </p>
              )}
            </>
          )}

          {step.kind === "ready" && (
            <>
              <div className="flex items-center gap-3.5">
                <FileText className="size-9 shrink-0 text-ink-3" strokeWidth={1.25} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[28px] leading-tight">{step.file.name}</p>
                  <p className="mt-0.5 font-mono text-[13px] text-ink-2">{bytes(step.file.size)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep({ kind: "empty" })}
                  aria-label="Remove this file"
                  className="grid size-10 shrink-0 place-items-center rounded-full border-[1.5px] border-line-bright text-ink-2 transition-colors hover:bg-paper-3 hover:text-ink"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
              <div className="border-t-[1.5px] border-dashed border-line" />
              <div className="flex flex-wrap items-end gap-x-7 gap-y-4">
                <fieldset>
                  <legend className="text-sm text-ink-2">Expires after</legend>
                  <div className="mt-2 flex gap-2">
                    {LIMITS.expiryDays.map((d) => (
                      <label key={d} className="cursor-pointer">
                        <input type="radio" name="expiry" checked={days === d} onChange={() => setDays(d)} className="sr-only" />
                        <span className="stamp font-mono text-[13px] text-ink-2">
                          <span className="px-2.5 py-1.5">{d === 1 ? "1 day" : `${d} days`}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="block">
                  <span className="text-sm text-ink-2">Download limit</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={LIMITS.maxDownloadsCap}
                    step={1}
                    value={limit}
                    onChange={(e) => setLimit(e.target.value)}
                    placeholder="No limit"
                    className="mt-2 block w-32 rounded-md border-[1.5px] border-line-bright bg-paper px-3 py-2.5 font-mono text-[13px] text-ink placeholder:text-ink-3 focus:border-post"
                  />
                </label>
              </div>

              {address && !vault && (
                <div className="flex gap-3 rounded-lg border border-post/20 bg-post/6 p-3.5 text-sm leading-relaxed">
                  <KeyRound className="mt-0.5 size-4 shrink-0 text-post" aria-hidden />
                  <p className="text-ink-2">
                    <span className="text-ink">Unlock your drop list</span> to see this drop&rsquo;s name and copy its link
                    again later, in My drops. It&rsquo;s one more free signature, and the key it makes stays in this tab.
                    Skip it, and the link you get next is the only copy.
                  </p>
                </div>
              )}

              {error && (
                <p role="alert" className="text-sm text-danger">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap gap-2.5">
                {!address ? (
                  <button type="button" onClick={signInFirst} disabled={!ready || waiting} className={primary}>
                    {waiting ? "Check your wallet" : "Sign in to upload"}
                  </button>
                ) : vault ? (
                  <button type="button" onClick={() => send(step.file, false)} className={primary}>
                    Encrypt and upload
                  </button>
                ) : (
                  <>
                    <button type="button" onClick={() => send(step.file, true)} disabled={waiting} className={primary}>
                      {waiting ? "Check your wallet" : "Unlock and upload"}
                    </button>
                    <button type="button" onClick={() => send(step.file, false)} disabled={waiting} className={secondary}>
                      Upload without it
                    </button>
                  </>
                )}
              </div>
              {!address && (
                <p className="text-xs leading-relaxed text-ink-3">
                  Signing in is a free signature that moves no funds. People you send the link to don&rsquo;t need a wallet.
                </p>
              )}
            </>
          )}

          {step.kind === "sending" && (
            <>
              <p className="truncate font-display text-[28px] leading-tight">{step.file.name}</p>
              <div>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <p className="text-ink-2">Encrypting and uploading</p>
                  <p className="tnum font-mono text-post">{percent}%</p>
                </div>
                <div
                  role="progressbar"
                  aria-label="Upload progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                  className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-paper-3"
                >
                  <div className="stripes h-full rounded-full" style={{ width: `${percent}%` }} />
                </div>
              </div>
              <p className="text-sm text-ink-3">Keep this tab open until the envelope is sealed.</p>
            </>
          )}

          {step.kind === "sealed" && (
            <>
              <div>
                <p className="flex items-center gap-2.5 font-display text-[32px] leading-none text-wax">
                  <Logo className="size-6 shrink-0" />
                  Sealed and stored
                </p>
                <p className="mt-2 truncate text-sm text-ink-2">
                  {step.file.name}, <span className="font-mono">{bytes(step.file.size)}</span>
                </p>
              </div>
              <div>
                <p className="text-sm text-ink-2">Your link</p>
                <div className="stamp mt-2">
                  <p className="bg-paper px-3.5 py-3 font-mono text-[13px] leading-normal break-all select-all">
                    {base}
                    <span className="text-wax">
                      #<Decrypt text={key} />
                    </span>
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <CopyButton text={step.drop.link} className={primary} />
                <button type="button" onClick={() => setStep({ kind: "empty" })} className={secondary}>
                  Send another file
                </button>
              </div>
              <p className="text-[13px] leading-relaxed text-ink-3">
                Expires <span className="font-mono">{when(step.drop.expiresAt)}</span>. Whoever has this link can open the
                file, so send it only to the person it&rsquo;s for.
              </p>
              {!step.drop.recoverable && (
                <p className="text-[13px] leading-relaxed text-ink-3">
                  You didn&rsquo;t unlock your drop list, so tensorBox can&rsquo;t show this link again. Copy it now.
                </p>
              )}
            </>
          )}
        </div>
      </div>

      <input
        ref={picker}
        type="file"
        tabIndex={-1}
        className="sr-only"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
