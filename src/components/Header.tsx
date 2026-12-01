"use client";

import { LogOut, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { short } from "@/lib/client/format";
import { messageOf } from "@/lib/client/http";
import { signIn, signOut, useWallet } from "@/lib/client/wallet";
import { secondary } from "./ui";

/** tensorBox's mark: a wax seal pressed with a line cube, the box whose three axes are the tensor's dimensions. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 42 42" aria-hidden="true" className={className}>
      <circle
        cx="21"
        cy="21"
        r="17"
        className="fill-wax stroke-wax"
        strokeWidth="4"
        strokeDasharray="3 2.4"
        strokeLinecap="round"
      />
      <circle cx="21" cy="21" r="12.5" fill="none" className="stroke-paper" strokeOpacity="0.4" />
      <path
        d="M21 12.5l7.4 4.25v8.5L21 29.5l-7.4-4.25v-8.5zM21 21l7.4-4.25M21 21v8.5M21 21l-7.4-4.25"
        fill="none"
        className="stroke-paper"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The name as a mark: the t of tensor is Bittensor's τ. Screen readers still hear "tensorBox". */
export function Wordmark({ className }: { className?: string }) {
  // ponytail: Instrument Serif has no Greek, so the τ comes from the system serif (Times on Mac, Windows and iOS).
  // Draw it as an SVG if another platform's τ looks off.
  return (
    <span role="img" aria-label="tensorBox" className={className}>
      τensor<span className="text-wax italic">Box</span>
    </span>
  );
}

export function Header() {
  const { ready, address } = useWallet();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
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

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:h-[84px] sm:px-6 lg:px-10">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded-lg">
          <Logo className="size-8 sm:size-10" />
          <Wordmark className="font-display text-[27px] leading-none sm:text-[32px]" />
        </Link>
        <nav className="flex min-w-0 items-center gap-1 sm:gap-4">
          <Link
            href="/drops"
            className="rounded-md px-2 py-2 text-sm whitespace-nowrap text-ink-2 transition-colors hover:text-ink sm:px-3 sm:text-[15px]"
          >
            My drops
          </Link>
          <a
            href="https://x.com/tensor_Box"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="tensorBox on X"
            title="tensorBox on X"
            className="grid size-9 shrink-0 place-items-center rounded-full text-ink-2 transition-colors hover:bg-paper-3 hover:text-ink"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="size-4" aria-hidden="true">
              <path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-7.4L5.5 22H2.3l7.3-8.4L1.9 2h6.5l4.5 6.8L18.9 2Zm-1.1 18h1.7L7.4 3.9H5.6L17.8 20Z" />
            </svg>
          </a>
          {address ? (
            <div className="flex items-center gap-1">
              {/* Too wide for small phones; the sign-out button stays. */}
              <span className="hidden font-mono text-sm text-ink-2 sm:inline" title={address}>
                {short(address)}
              </span>
              <button
                type="button"
                onClick={() => run(signOut)}
                disabled={busy}
                aria-label="Sign out"
                title="Sign out"
                className="grid size-9 place-items-center rounded-full text-ink-3 transition-colors hover:bg-paper-3 hover:text-ink"
              >
                <LogOut className="size-4" aria-hidden />
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => run(signIn)} disabled={!ready || busy} className={`${secondary} whitespace-nowrap`}>
              {busy ? "Signing in" : "Sign in"}
            </button>
          )}
        </nav>
      </div>
      {error && (
        <div role="alert" className="border-t border-danger/30 bg-danger/10">
          <div className="mx-auto flex max-w-7xl items-start justify-between gap-3 px-4 py-2.5 text-sm text-danger sm:px-6 lg:px-10">
            <p>{error}</p>
            <button type="button" onClick={() => setError(null)} aria-label="Dismiss" className="shrink-0 rounded-full p-0.5 hover:text-ink">
              <X className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
