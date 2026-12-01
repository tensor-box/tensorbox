"use client";

import { KeyRound, Lock, Trash2 } from "lucide-react";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CopyButton } from "@/components/CopyButton";
import { Header } from "@/components/Header";
import { Decrypt } from "@/components/fx/Decrypt";
import { danger, primary, secondary } from "@/components/ui";
import { LIMITS, type MyDrop, type MyDropsResponse } from "@/lib/api";
import { bytes, when } from "@/lib/client/format";
import { api, messageOf } from "@/lib/client/http";
import { getVault, signIn, unlockVault, useWallet } from "@/lib/client/wallet";
import { b64u, openBox, unwrapKey } from "@/lib/crypto";

type Opened = Record<string, { name: string; link: string }>;
type List = MyDropsResponse & { opened: Opened };
type Loaded = { address: string } & (List | { error: string });

/** Unwraps each drop's key with the vault key to read its name and rebuild its link. */
async function open(drops: MyDrop[], vault: CryptoKey): Promise<Opened> {
  const opened: Opened = {};
  await Promise.all(
    drops.map(async (d) => {
      if (!d.ownerKey) return;
      try {
        const key = await unwrapKey(vault, d.ownerKey);
        const meta = await (await openBox(key)).decryptMeta(d.meta);
        opened[d.id] = { name: meta.name, link: `${window.location.origin}/d/${d.id}#${b64u.encode(key)}` };
      } catch {
        // Wrapped under another vault key (some smart wallets sign differently each time): stays locked.
      }
    }),
  );
  return opened;
}

const COLUMNS = "lg:grid-cols-[minmax(0,1fr)_4.5rem_8.75rem_8.75rem_6rem_15.5rem] lg:gap-3";

export default function MyDropsPage() {
  const { ready, address, vault } = useWallet();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  useEffect(() => {
    if (!address) return;
    let live = true;
    (async () => {
      let next: Loaded;
      try {
        const res = await api<MyDropsResponse>("/api/drops");
        const key = getVault();
        next = { address, ...res, opened: key ? await open(res.drops, key) : {} };
      } catch (e) {
        next = { address, error: messageOf(e) };
      }
      if (live) setLoaded(next);
    })();
    return () => {
      live = false;
    };
  }, [address, version]);

  async function act(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  const unlockNames = (drops: MyDrop[]) =>
    act(async () => {
      const opened = await open(drops, await unlockVault());
      setLoaded((l) => (l && "drops" in l ? { ...l, opened } : l));
    });

  const remove = (id: string) =>
    act(async () => {
      await api(`/api/drops/${encodeURIComponent(id)}`, "DELETE");
      setConfirming(null);
      setLoaded((l) => (l && "drops" in l ? { ...l, drops: l.drops.filter((d) => d.id !== id) } : l));
      setVersion((v) => v + 1); // refresh the usage total
    });

  const list = loaded?.address === address ? loaded : null;
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-10 lg:py-20">
        <h1 className="font-display text-[clamp(3.5rem,12vw,7.5rem)] leading-[0.95] tracking-[-0.03em]">
          My drops
        </h1>

        {!ready ? (
          <p className="mt-8 text-ink-3">Checking your sign-in…</p>
        ) : !address ? (
          <div className="mt-8 max-w-xl">
            <p className="text-lg leading-relaxed text-ink-2">
              Sign in with the wallet you used to make your drops. It&rsquo;s a free signature that moves no funds.
            </p>
            <button type="button" onClick={() => act(signIn)} disabled={busy} className={`${primary} mt-6`}>
              {busy ? "Check your wallet" : "Sign in"}
            </button>
            {error && (
              <p role="alert" className="mt-4 text-sm text-danger">
                {error}
              </p>
            )}
          </div>
        ) : !list ? (
          <p className="mt-8 text-ink-3">Loading your drops…</p>
        ) : "error" in list ? (
          <p role="alert" className="mt-8 text-danger">
            {list.error}
          </p>
        ) : (
          <>
            <div className="mt-10 grid gap-8 lg:grid-cols-2 lg:items-end lg:gap-12">
              <div>
                <p className="flex flex-wrap justify-between gap-x-4 text-sm">
                  <span className="text-ink-2">Storage in use</span>
                  <span className="tnum font-mono">
                    {bytes(list.usedBytes)} of {bytes(LIMITS.maxLiveBytesPerWallet)}
                  </span>
                </p>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-paper-3" aria-hidden>
                  <div
                    className="stripes h-full rounded-full"
                    style={{ width: `${Math.min(100, (list.usedBytes / LIMITS.maxLiveBytesPerWallet) * 100)}%` }}
                  />
                </div>
              </div>
              {vault ? (
                <p className="flex items-center gap-2 text-sm text-ink-2">
                  <KeyRound className="size-4 shrink-0 text-post" aria-hidden />
                  Names are unlocked in this tab. Drops made without unlocking stay locked.
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                  <button type="button" onClick={() => unlockNames(list.drops)} disabled={busy} className={secondary}>
                    <KeyRound className="size-4" aria-hidden />
                    {busy ? "Check your wallet" : "Unlock names"}
                  </button>
                  <p className="text-sm text-ink-3">Signs a free message. The key it makes stays in this tab.</p>
                </div>
              )}
            </div>

            {error && (
              <p role="alert" className="mt-6 text-sm text-danger">
                {error}
              </p>
            )}

            {list.drops.length === 0 ? (
              <div className="mt-12 border-t border-line pt-10">
                <p className="text-lg text-ink-2">No drops yet.</p>
                <Link href="/" className={`${primary} mt-6`}>
                  Make a drop
                </Link>
              </div>
            ) : (
              <>
                <div aria-hidden className={`mt-12 hidden gap-4 pb-3 text-xs text-ink-3 lg:grid ${COLUMNS}`}>
                  <span>Name</span>
                  <span>Size</span>
                  <span>Created</span>
                  <span>Expires</span>
                  <span>Downloads</span>
                </div>
                <ul className="mt-8 divide-y divide-line border-y border-line lg:mt-0">
                  <AnimatePresence>
                    {list.drops.map((d, i) => (
                      <Row
                        key={d.id}
                        drop={d}
                        index={i}
                        opened={list.opened[d.id]}
                        confirming={confirming === d.id}
                        busy={busy}
                        onAsk={() => setConfirming(d.id)}
                        onKeep={() => setConfirming(null)}
                        onDelete={() => remove(d.id)}
                      />
                    ))}
                  </AnimatePresence>
                </ul>
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}

type RowProps = {
  drop: MyDrop;
  index: number;
  opened: Opened[string] | undefined;
  confirming: boolean;
  busy: boolean;
  onAsk: () => void;
  onKeep: () => void;
  onDelete: () => void;
};

/** One drop. Rows slide in one after another; a deleted drop's name dissolves while its row folds away. */
function Row({ drop: d, index, opened, confirming, busy, onAsk, onKeep, onDelete }: RowProps) {
  const present = useIsPresent();
  const still = useReducedMotion();
  return (
    <motion.li
      initial={still ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0, transition: { delay: Math.min(index, 12) * 0.04 } }}
      exit={
        still
          ? { opacity: 0, transition: { duration: 0 } }
          : { opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0, transition: { delay: opened ? 0.5 : 0, duration: 0.35 } }
      }
      className={`grid gap-4 py-5 lg:items-center ${COLUMNS} ${present ? "" : "overflow-hidden"}`}
    >
      <div className="min-w-0">
        {opened ? (
          <p className="truncate font-display text-xl leading-tight">
            <Decrypt text={opened.name} mode={present ? "resolve" : "dissolve"} />
          </p>
        ) : (
          <p className="flex items-center gap-2 text-ink-3">
            <Lock className="size-4 shrink-0" aria-hidden />
            Locked
          </p>
        )}
        <p className="mt-1 truncate font-mono text-xs text-ink-3">{d.id}</p>
        {!d.ready && <p className="mt-1 text-xs text-danger">The upload didn&rsquo;t finish.</p>}
      </div>
      <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4 lg:contents">
        <div>
          <dt className="text-xs text-ink-3 lg:sr-only">Size</dt>
          <dd className="mt-1 font-mono lg:mt-0">{bytes(d.size)}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-3 lg:sr-only">Created</dt>
          <dd className="mt-1 font-mono lg:mt-0">{when(d.createdAt)}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-3 lg:sr-only">Expires</dt>
          <dd className="mt-1 font-mono lg:mt-0">{when(d.expiresAt)}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-3 lg:sr-only">Downloads</dt>
          <dd className="mt-1 font-mono lg:mt-0">
            {d.maxDownloads === null ? d.downloads : `${d.downloads} of ${d.maxDownloads}`}
          </dd>
        </div>
      </dl>
      <div className="flex flex-wrap gap-2 lg:flex-nowrap lg:justify-end">
        {confirming ? (
          <>
            <button type="button" onClick={onDelete} disabled={busy} className={danger}>
              Delete for good
            </button>
            <button type="button" onClick={onKeep} className={secondary}>
              Keep
            </button>
          </>
        ) : (
          <>
            {opened && d.ready && <CopyButton text={opened.link} />}
            <button
              type="button"
              onClick={onAsk}
              aria-label={`Delete ${opened?.name ?? "this drop"}`}
              className={secondary}
            >
              <Trash2 className="size-4" aria-hidden />
              Delete
            </button>
          </>
        )}
      </div>
    </motion.li>
  );
}
