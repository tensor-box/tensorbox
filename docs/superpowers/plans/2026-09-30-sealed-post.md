# Sealed post Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle TaoBox from the dark "Sealed matter" look (too close to infernoai.live) to the light "Sealed post" identity: paper, ink, a wax seal and airmail stripes, with the Seal redrawn as an envelope.

**Architecture:** The new tokens, fonts and component classes land in `globals.css`, `layout.tsx` and `ui.ts`. Components keep their logic and change their drawing and markup. Tasks 1 to 6 touch disjoint files and run in parallel; Task 7 is the lead's cleanup, checks, final review and push.

**Tech Stack:** Next.js 16.3 App Router, React 19.2, TypeScript, Tailwind v4 (`@theme`, `@layer components`), `motion` 13, `lucide-react`, Canvas 2D, `next/font/google` (Instrument Serif, Geist, Geist Mono).

**Spec:** `docs/superpowers/specs/2026-09-30-sealed-post-design.md` (mockup artboards in `docs/superpowers/specs/2026-09-30-sealed-post-mockup/`).

## Global Constraints

- No new packages. Import only from `react`, `motion/react`, `lucide-react`, `next/*` and the project.
- Colours only through theme tokens: `paper`, `paper-2`, `paper-3`, `line`, `line-bright`, `ink`, `ink-2`, `ink-3`, `wax`, `post`, `ok`, `danger` (Tailwind classes or `var(--color-*)`). The old tokens `void`, `acid`, `volt` and `.chrome-text` are gone. No raw hex in components. Never bold `font-display` (Instrument Serif has one weight).
- Copy: existing strings stay exactly as they are, except the approved changes: "Drop a file into the envelope" (was "…into the box"), "Keep this tab open until the envelope is sealed." (was "…until the box locks."). New strings, exactly: "Only ciphertext leaves your device", "Straight answers about what TaoBox can and can’t see.", "In your browser", "On Bittensor", "In the link", "No. 1" / "No. 2" / "No. 3".
- Reduced motion (`prefers-reduced-motion: reduce`): every loop off, final frames shown.
- React 19 lint: no synchronous setState inside `useEffect`, no `ref.current` reads during render.
- Don't touch `src/lib/**`, `next.config.ts`, `package.json`. `globals.css`, `layout.tsx`, `ui.ts` and `AGENTS.md` are lead-owned; only Task 1 edits them.
- Subagents: don't run `next dev` or `next build`, don't commit or change git state, and write any probe output (browser profiles, screenshots) outside the repo, in the session scratchpad.
- `npx tsc --noEmit` checks the whole project. While other tasks run in parallel, judge only errors in your own files.
- Comments: plain, sentence case, only where the why isn't obvious (match `src/components/Seal.tsx`).

## File map

| File | Task |
|---|---|
| `src/app/globals.css`, `src/app/layout.tsx`, `src/components/ui.ts`, `src/components/Header.tsx`, `src/app/icon.svg` (new), `src/app/favicon.ico` (delete), `AGENTS.md`, `scripts/fx-check.ts` | 1 |
| `src/components/fx/KineticField.tsx` | 2 |
| `src/components/Seal.tsx` | 3 |
| `src/app/page.tsx`, `src/components/Steps.tsx` | 4 |
| `src/components/DropZone.tsx` | 5 |
| `src/app/d/[id]/page.tsx`, `src/app/drops/page.tsx` | 6 |
| `src/components/fx/Glow.tsx` (delete) | 7 (lead) |

---

## Phase 1: Tasks 1 to 6 run in parallel

### Task 1: theme, fonts, buttons, header, favicon, docs

**Files:**
- Replace: `src/app/globals.css`, `src/app/layout.tsx`, `src/components/ui.ts`, `src/components/Header.tsx`
- Create: `src/app/icon.svg`; delete: `src/app/favicon.ico`
- Modify: `AGENTS.md` (the Theme and Effects paragraphs), `scripts/fx-check.ts` (two asserts)

**Interfaces:**
- Produces tokens `bg-paper` … `text-post` (see the `@theme` block) and component classes `.press`, `.paper-shadow`, `.lift`, `.stamp` (+ the `:checked + .stamp` radio pattern), `.airmail`, `.airmail-march`, `.stripes`, `.ink-draw`, `.ticker`, `.art-seal`, `.art-travel`, `.art-node`, `.art-lift`, `.art-key`, `.step-art` with `[data-play]`.
- Produces `Logo({ className })` from `src/components/Header.tsx` (a wax seal with a τ), and `primary` / `secondary` / `danger` from `ui.ts`.

- [ ] **Step 1: Replace `src/app/globals.css` with:**

```css
@import "tailwindcss";

/* "Sealed post": warm paper, ink, a wax seal and airmail stripes. The file goes into an envelope and gets sealed;
   the link is its postage label, with the key part in wax red. */
@theme {
  --color-paper: #f4eee3;
  --color-paper-2: #fbf8f1;
  --color-paper-3: #efe7d8;
  --color-line: rgb(30 34 51 / 0.14);
  --color-line-bright: rgb(30 34 51 / 0.3);
  --color-ink: #1e2233;
  --color-ink-2: #4e5263;
  --color-ink-3: #62667a;
  --color-wax: #a8261e;
  --color-post: #1f3a93;
  --color-ok: #2e6b45;
  --color-danger: #c2410c;
  --font-display: var(--font-instrument-serif), ui-serif, Georgia, serif;
  --font-sans: var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif;
  --font-mono: var(--font-geist-mono), ui-monospace, monospace;
}

html {
  color-scheme: light;
  /* Deep links land below the sticky header. */
  scroll-padding-top: 5.5rem;
}

body {
  background: var(--color-paper);
  color: var(--color-ink);
  font-family: var(--font-sans);
}

::selection {
  background: var(--color-wax);
  color: var(--color-paper-2);
}

:focus-visible {
  outline: 2px solid var(--color-post);
  outline-offset: 2px;
}

@layer components {
  .tnum {
    font-variant-numeric: tabular-nums;
  }

  /* The main button sits on an ink ledge and sinks into it when pressed, like a stamp. */
  .press {
    box-shadow: 0 4px 0 color-mix(in oklab, var(--color-ink) 55%, black);
    transition:
      transform 80ms ease,
      box-shadow 80ms ease;
  }
  .press:active:not(:disabled) {
    transform: translateY(3px);
    box-shadow: 0 1px 0 color-mix(in oklab, var(--color-ink) 55%, black);
  }

  /* Paper on a desk: a soft ink shadow. */
  .paper-shadow {
    box-shadow: 0 30px 60px -36px color-mix(in oklab, var(--color-ink) 45%, transparent);
  }

  /* Cards rise like a sheet of paper under a mouse. */
  @media (hover: hover) {
    .lift {
      transition:
        transform 200ms ease,
        box-shadow 200ms ease;
    }
    .lift:hover {
      transform: translateY(-2px);
      box-shadow: 0 36px 60px -32px color-mix(in oklab, var(--color-ink) 50%, transparent);
    }
  }

  /* A postage stamp: a perforated edge around a framed label (its child). For a radio choice, put
     <input class="sr-only"> right before it. */
  .stamp {
    padding: 3px;
    border: 1.5px dashed var(--color-line-bright);
    background: var(--color-paper-2);
  }
  .stamp > * {
    display: block;
    border: 1px solid var(--color-line);
  }
  :checked + .stamp,
  :checked + .stamp > * {
    border-color: var(--color-wax);
  }
  :checked + .stamp > * {
    background: var(--color-wax);
    color: var(--color-paper-2);
  }
  :focus-visible + .stamp {
    outline: 2px solid var(--color-post);
    outline-offset: 2px;
  }

  /* Airmail frame: red and blue stripes around a card. They march only while data moves (.airmail-march). */
  .airmail {
    position: relative;
    isolation: isolate;
    overflow: hidden;
    padding: 8px;
    border-radius: 16px;
  }
  .airmail::before {
    content: "";
    position: absolute;
    inset: -80px;
    z-index: -1;
    background: repeating-linear-gradient(
      135deg,
      var(--color-wax) 0 16px,
      var(--color-paper-2) 16px 24px,
      var(--color-post) 24px 40px,
      var(--color-paper-2) 40px 48px
    );
  }
  .airmail-march::before {
    animation: march 900ms linear infinite;
  }

  /* The same stripes, small, for progress bars. */
  .stripes {
    background: repeating-linear-gradient(
      135deg,
      var(--color-wax) 0 8px,
      var(--color-paper-2) 8px 11px,
      var(--color-post) 11px 19px,
      var(--color-paper-2) 19px 22px
    );
  }

  /* The headline's ink underline draws itself once; each path has pathLength="1". */
  .ink-draw path {
    stroke-dasharray: 1;
    animation: ink-draw 900ms cubic-bezier(0.65, 0, 0.35, 1) 250ms both;
  }
  .ink-draw path + path {
    animation-delay: 600ms;
  }

  /* The postmark band's bytes: two copies, so it loops without a seam. */
  .ticker {
    display: flex;
    width: max-content;
    animation: ticker 80s linear infinite;
  }

  /* How a drop works: each card's picture plays while on screen (Steps sets data-play). Their plain styles
     are the still picture shown under reduced motion. */
  .art-seal {
    transform-box: fill-box;
    transform-origin: center;
    animation: art-seal 3.2s ease-out infinite;
    animation-delay: var(--d, 0s);
  }
  .art-travel {
    animation: art-travel 2.4s ease-in infinite;
    animation-delay: var(--d, 0s);
  }
  .art-node {
    animation: art-node 2.4s infinite;
    animation-delay: var(--d, 0s);
  }
  .art-lift {
    transform: translateY(-9px);
    opacity: 0.6;
    animation: art-lift 4s ease-in-out infinite;
  }
  .art-key {
    transform-box: fill-box;
    transform-origin: 20% 50%;
    animation: art-key 4s ease-in-out infinite;
  }
  /* After the .art-* rules: their animation shorthands would reset the play state. */
  .step-art * {
    animation-play-state: paused;
  }
  [data-play="true"] .step-art * {
    animation-play-state: running;
  }
}

/* 48px stripes at 135deg repeat every 48 × √2 px along x. */
@keyframes march {
  to {
    transform: translateX(67.88px);
  }
}
@keyframes ink-draw {
  from {
    stroke-dashoffset: 1;
  }
}
@keyframes ticker {
  to {
    transform: translateX(-50%);
  }
}
@keyframes art-seal {
  0%,
  8% {
    opacity: 0;
    transform: scale(1.8);
  }
  18% {
    opacity: 1;
    transform: scale(0.9);
  }
  24%,
  86% {
    opacity: 1;
    transform: scale(1);
  }
  100% {
    opacity: 0;
    transform: scale(1);
  }
}
@keyframes art-travel {
  from {
    stroke-dashoffset: 6;
  }
  to {
    stroke-dashoffset: -100;
  }
}
@keyframes art-node {
  0%,
  85%,
  100% {
    fill: var(--color-paper-2);
  }
  92% {
    fill: var(--color-wax);
  }
}
@keyframes art-lift {
  0%,
  20%,
  100% {
    transform: none;
    opacity: 1;
  }
  40%,
  80% {
    transform: translateY(-9px);
    opacity: 0.6;
  }
}
@keyframes art-key {
  0%,
  30%,
  65%,
  100% {
    transform: none;
  }
  45% {
    transform: rotate(-10deg);
  }
  55% {
    transform: rotate(6deg);
  }
}

/* Answers slide open where the browser can animate to an auto height. */
@supports (interpolate-size: allow-keywords) {
  :root {
    interpolate-size: allow-keywords;
  }
  details::details-content {
    block-size: 0;
    overflow: clip;
    overflow-clip-margin: 4px; /* keeps focus rings inside an answer whole */
    transition:
      block-size 0.35s ease,
      content-visibility 0.35s allow-discrete;
  }
  details[open]::details-content {
    block-size: auto;
  }
}

/* Without JavaScript, Reveal can't fade sections in, so show them. */
@media (scripting: none) {
  [data-reveal] {
    opacity: 1 !important;
    transform: none !important;
  }
}

@media (prefers-reduced-motion: reduce) {
  .airmail-march::before,
  .ticker,
  .step-art *,
  .ink-draw path {
    animation: none !important;
  }
  .lift:hover {
    transform: none;
  }
  [data-reveal] {
    opacity: 1 !important;
    transform: none !important;
  }
  details::details-content {
    transition: none !important;
  }
}
```

- [ ] **Step 2: Replace `src/app/layout.tsx` with:**

```tsx
import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import "./globals.css";

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const display = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: { default: "TaoBox: private file drops on Bittensor", template: "%s | TaoBox" },
  description:
    "Send files only your recipient can open. Encrypted in your browser, stored on Bittensor, and the key lives only in your link.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full bg-paper font-sans text-ink">{children}</body>
    </html>
  );
}
```

- [ ] **Step 3: Replace `src/components/ui.ts` with:**

```ts
/** Shared button looks. The ink button is the one main action on screen; it presses in like a stamp. */
export const primary =
  "press inline-flex items-center justify-center gap-2 rounded-[7px] bg-ink px-6 py-3 text-[15px] font-medium text-paper-2 disabled:cursor-not-allowed disabled:opacity-50";

export const secondary =
  "inline-flex items-center justify-center gap-2 rounded-[7px] border-[1.5px] border-ink px-5 py-2.5 text-[15px] font-medium text-ink transition-colors hover:bg-paper-3 disabled:cursor-not-allowed disabled:opacity-50";

export const danger =
  "inline-flex items-center justify-center gap-2 rounded-[7px] border-[1.5px] border-danger px-5 py-2.5 text-[15px] font-medium text-danger transition-colors hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-50";
```

- [ ] **Step 4: Replace `src/components/Header.tsx` with** (the state and handlers are unchanged; the logo, header surface and classes change):

```tsx
"use client";

import { LogOut, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { short } from "@/lib/client/format";
import { messageOf } from "@/lib/client/http";
import { signIn, signOut, useWallet } from "@/lib/client/wallet";
import { secondary } from "./ui";

/** TaoBox's mark: a wax seal pressed with a τ. */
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
        d="M14 17h14M20.5 17v8.5q0 4 4 4"
        fill="none"
        className="stroke-paper"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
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
          <span className="font-display text-[27px] leading-none sm:text-[32px]">TaoBox</span>
        </Link>
        <nav className="flex min-w-0 items-center gap-1 sm:gap-4">
          <Link
            href="/drops"
            className="rounded-md px-2 py-2 text-sm whitespace-nowrap text-ink-2 transition-colors hover:text-ink sm:px-3 sm:text-[15px]"
          >
            My drops
          </Link>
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
```

- [ ] **Step 5: Favicon.** Create `src/app/icon.svg`:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 42 42">
  <circle cx="21" cy="21" r="17" fill="#a8261e" stroke="#a8261e" stroke-width="4" stroke-dasharray="3 2.4" stroke-linecap="round"/>
  <circle cx="21" cy="21" r="12.5" fill="none" stroke="#f4eee3" stroke-opacity="0.4"/>
  <path d="M14 17h14M20.5 17v8.5q0 4 4 4" fill="none" stroke="#f4eee3" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
```

Then delete `src/app/favicon.ico` (it is the create-next-app default; Next serves `icon.svg` instead): `rm src/app/favicon.ico`.

- [ ] **Step 6: AGENTS.md.** Replace the whole paragraph that starts `**Theme "Sealed matter".**` and the whole paragraph that starts `**Effects** live in` (both, up to the blank line before `**Voice.**`) with:

```markdown
**Theme "Sealed post".** Warm paper, ink, a wax seal and airmail stripes: the file goes into an envelope, gets
sealed, and the link is its postage label. Light only. Surfaces `bg-paper`, `bg-paper-2` (cards), `bg-paper-3`
(bands, insets); rules `border-line`, `border-line-bright`; text `text-ink`, `text-ink-2`, `text-ink-3`.
Accents: `wax` (wax red: the seal, the key, the one highlight per view), `post` (airmail blue: things that move,
progress, links, focus), `ok`, `danger` (vermilion, always as words). Never raw hex in components.
`font-display` (Instrument Serif, 400 and italic; never bold it) for headings, `font-sans` (Geist) for body and
UI, `font-mono` (Geist Mono) for bytes, ids, sizes and small labels. Buttons are 7px-radius rectangles, not
pills: `primary` (ink, presses in like a stamp), `secondary` (ink outline), `danger`. Component classes in
`globals.css`: `.stamp` (perforated chip; a radio's `:checked + .stamp` fills wax), `.airmail` (+ `.airmail-march`
only while data moves), `.stripes`, `.paper-shadow`, `.lift`, `.press`, `.tnum`. Motion must mean something
(bytes moving = data moving). Always respect `prefers-reduced-motion` with a static fallback.

**Effects** live in `src/components/fx/`: `KineticField` (ruled letter-paper lines that bend toward the pointer;
call `ripple(x, y)` for real events, like the envelope being sealed), `Decrypt` (`resolve` for text shown the
moment it's decrypted or created, like file names and a new link's key; `dissolve` for deletions; not for
headlines) and `Reveal` (fade in once on scroll). The Seal (`src/components/Seal.tsx`) is the envelope. Only one
canvas per screen animates continuously (the Seal); everything else moves on an event or while on screen, and all
of it goes still under reduced motion.
```

- [ ] **Step 7: fx-check.** In `scripts/fx-check.ts`, after the line `assert.equal(frame(chars, "resolve", 1, first), text);` add:

```ts
assert.equal(frame(chars, "resolve", 0.5, first), "Send 2 fiaaa, aaa."); // the left half resolves first
```

and after the line `assert.equal(frame(chars, "wave", 0.5, first), "Send 2 aaaaa, now.");` add:

```ts
assert.equal(frame(chars, "wave", 0.25, first), "Saaa 0 files, now."); // the band moves left to right
```

- [ ] **Step 8: Check**

Run: `node scripts/fx-check.ts` (expect `fx-check: ok`), `npx tsc --noEmit` (only this task's files count), `npx eslint src/components/ui.ts src/components/Header.tsx src/app/layout.tsx scripts/fx-check.ts`.
Expected: no errors in these files.

- [ ] **Step 9 (lead): Review and commit**

---

### Task 2: KineticField becomes ruled paper lines

**Files:**
- Replace: `src/components/fx/KineticField.tsx`

**Interfaces:**
- Keeps `KineticField({ className?: string })` and `ripple(x: number, y: number)` exactly (callers unchanged).

- [ ] **Step 1: Replace `src/components/fx/KineticField.tsx` with:**

```tsx
"use client";

import { useEffect, useRef } from "react";

type Ripple = { x: number; y: number; born: number; tint: string; alpha: number; speed: number; life: number };

const STEP = 16; // spacing of the points along each line, px
const REACH = 260; // how far the pointer's pull reaches, px
const WARP = 24; // the most a point moves toward the pointer, px

/** Every mounted field, so `ripple` can reach them. */
const fields = new Set<(x: number, y: number) => void>();

/** A wax ripple from a point on screen (client px) through every field: the envelope being sealed. */
export function ripple(x: number, y: number) {
  fields.forEach((send) => send(x, y));
}

/**
 * Ruled letter-paper lines that bend toward a mouse or pen and ripple where you click or tap. Adapted from
 * satoriui's Kinetic Grid on 21st.dev. Fills its `relative` parent and draws frames only while something moves:
 * paused offscreen and in hidden tabs, still under reduced motion. Touch moves don't bend it, so scrolling stays
 * calm.
 */
export function KineticField({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const css = getComputedStyle(canvas);
    const token = (name: string) => css.getPropertyValue(name).trim();
    const post = token("--color-post");
    const wax = token("--color-wax");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");

    let W = 0;
    let H = 0;
    let raf = 0;
    let last = 0;
    let onScreen = true;
    let here = false; // the pointer is over the field
    let presence = 0; // eases toward 1 while it's here, toward 0 once it leaves
    const pointer = { x: 0, y: 0 }; // eases toward `target`
    const target = { x: 0, y: 0 };
    let ripples: Ripple[] = [];

    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, W, H);
      const gap = W < 640 ? 32 : 40; // ruling, like letter paper
      const cols = Math.max(2, Math.ceil(W / STEP)) + 1;
      const cw = W / (cols - 1);
      const lines: { xs: number[]; ys: number[]; lit: number[] }[] = [];
      for (let gy = gap; gy < H; gy += gap) {
        const xs: number[] = [];
        const ys: number[] = [];
        const lit: number[] = []; // 0..1: how close each point is to the pointer
        for (let col = 0; col < cols; col++) {
          const gx = col * cw;
          // Line ends barely move, so the lines stay pinned to the section's sides.
          const pin = Math.min(col / 1.5, (cols - 1 - col) / 1.5, 1) ** 2;
          let x = gx;
          let y = gy;
          const dx = gx - pointer.x;
          const dy = gy - pointer.y;
          const d = Math.hypot(dx, dy);
          if (d > 0 && d < REACH) {
            const pull = (1 - d / REACH) ** 2 * Math.min(1, d / 60) * WARP * pin * presence;
            x -= (dx / d) * pull;
            y -= (dy / d) * pull;
          }
          for (const r of ripples) {
            const age = Math.max(0, now - r.born);
            const rx = gx - r.x;
            const ry = gy - r.y;
            const rd = Math.hypot(rx, ry) || 1;
            const off = rd - (age / 1000) * r.speed; // + ahead of the ring, - behind it
            if (Math.abs(off) < 55) {
              const push = (1 - Math.abs(off) / 55) * (1 - age / r.life) * 18 * pin * Math.sign(off);
              x -= (rx / rd) * push;
              y -= (ry / rd) * push;
            }
          }
          const p = Math.max(0, 1 - d / REACH) * pin * presence;
          xs.push(x);
          ys.push(y);
          lit.push(p * p * (3 - 2 * p));
        }
        lines.push({ xs, ys, lit });
      }

      // The ruled lines, then the stretch near the pointer drawn darker over them.
      ctx.globalAlpha = 0.12;
      ctx.lineWidth = 1;
      ctx.strokeStyle = post;
      ctx.beginPath();
      for (const l of lines) {
        ctx.moveTo(l.xs[0], l.ys[0]);
        for (let i = 1; i < l.xs.length; i++) ctx.lineTo(l.xs[i], l.ys[i]);
      }
      ctx.stroke();
      ctx.lineWidth = 1.5;
      for (const l of lines) {
        for (let i = 1; i < l.xs.length; i++) {
          const t = (l.lit[i - 1] + l.lit[i]) / 2;
          if (t < 0.01) continue;
          ctx.globalAlpha = 0.55 * t;
          ctx.beginPath();
          ctx.moveTo(l.xs[i - 1], l.ys[i - 1]);
          ctx.lineTo(l.xs[i], l.ys[i]);
          ctx.stroke();
        }
      }

      for (const r of ripples) {
        const age = Math.max(0, now - r.born);
        ctx.globalAlpha = r.alpha * (1 - age / r.life);
        ctx.strokeStyle = r.tint;
        ctx.beginPath();
        ctx.arc(r.x, r.y, (age / 1000) * r.speed, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    const busy = () =>
      ripples.length > 0 ||
      Math.abs(presence - (here ? 1 : 0)) > 0.01 ||
      Math.abs(target.x - pointer.x) + Math.abs(target.y - pointer.y) > 0.5;
    const tick = (now: number) => {
      raf = 0;
      // The same easing at any frame rate; the first frame after a rest takes one normal step.
      const k = 1 - Math.exp(-(last ? Math.min(64, now - last) : 16) / 200);
      last = now;
      pointer.x += (target.x - pointer.x) * k;
      pointer.y += (target.y - pointer.y) * k;
      presence += ((here ? 1 : 0) - presence) * k;
      ripples = ripples.filter((r) => now - r.born < r.life);
      draw(now);
      if (busy()) schedule();
      else last = 0;
    };
    const schedule = () => {
      if (!raf && onScreen && !document.hidden && !motion.matches) raf = requestAnimationFrame(tick);
    };

    const local = (clientX: number, clientY: number) => {
      const r = canvas.getBoundingClientRect();
      const x = clientX - r.left;
      const y = clientY - r.top;
      return { x, y, inside: x >= 0 && y >= 0 && x <= r.width && y <= r.height };
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !onScreen || motion.matches) return;
      const p = local(e.clientX, e.clientY);
      if (!p.inside && !here) return;
      if (p.inside && !here) {
        pointer.x = p.x; // appear at the pointer rather than sliding in from where it left
        pointer.y = p.y;
      }
      here = p.inside;
      target.x = p.x;
      target.y = p.y;
      schedule();
    };
    const add = (clientX: number, clientY: number, lock: boolean) => {
      if (motion.matches) return;
      const p = local(clientX, clientY);
      if (!lock && !p.inside) return;
      const born = performance.now();
      ripples.push(
        lock
          ? { x: p.x, y: p.y, born, tint: wax, alpha: 0.5, speed: 520, life: 1400 }
          : { x: p.x, y: p.y, born, tint: post, alpha: 0.25, speed: 400, life: 830 },
      );
      schedule();
    };
    const onUp = (e: PointerEvent) => {
      if (e.button === 0) add(e.clientX, e.clientY, false);
    };
    const send = (x: number, y: number) => add(x, y, true);
    const onOut = (e: PointerEvent) => {
      if (e.relatedTarget) return; // still inside the page
      here = false;
      schedule();
    };
    const repaint = () => {
      fit(); // resizing clears the canvas
      draw(performance.now());
    };
    const onMotion = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      ripples = [];
      presence = 0;
      here = false;
      draw(performance.now());
    };

    const resized = new ResizeObserver(repaint);
    resized.observe(canvas);
    const visible = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      schedule();
    });
    visible.observe(canvas);
    fields.add(send);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointerout", onOut, { passive: true });
    document.addEventListener("visibilitychange", schedule);
    motion.addEventListener("change", onMotion);
    return () => {
      cancelAnimationFrame(raf);
      fields.delete(send);
      resized.disconnect();
      visible.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointerout", onOut);
      document.removeEventListener("visibilitychange", schedule);
      motion.removeEventListener("change", onMotion);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 size-full [mask-image:linear-gradient(to_bottom,black_70%,transparent)] ${className}`}
    />
  );
}
```

- [ ] **Step 2: Check** — `npx tsc --noEmit` (only this file counts) and `npx eslint src/components/fx/KineticField.tsx`.

- [ ] **Step 3 (lead): Review and commit**

---

### Task 3: the Seal becomes the envelope

**Files:**
- Replace: `src/components/Seal.tsx`

**Interfaces:**
- Keeps `Seal({ state, progress, reverse?, className?, onLock? })` and `type SealState` exactly. `onLock(x, y)` now gets the wax seal's centre, once per seal, never on still frames.

- [ ] **Step 1: Replace `src/components/Seal.tsx` with:**

```tsx
"use client";

import { useEffect, useRef } from "react";

/**
 * idle: no file yet. ready: a file waits (reversed: the sealed envelope waits). moving: bytes in flight,
 * following `progress`. done: the envelope is sealed (reversed: the file is whole again).
 */
export type SealState = "idle" | "ready" | "moving" | "done";

type Props = {
  state: SealState;
  progress: number;
  reverse?: boolean;
  className?: string;
  onLock?: (x: number, y: number) => void;
};
type Point = { x: number; y: number };
/** st: 0 at rest in the file, 1 flying, 2 landed (in the envelope, or back in the file when reversed). */
type Cell = { c: number; r: number; text: string; t: number; st: 0 | 1 | 2 };
/** A byte in flight: from its cell, or (idle) from a loose point. */
type Bit = { bend: number; born: number; dur: number; text: string } & ({ cell: Cell } | { cell: null; from: Point });

const HEX = "0123456789ABCDEF";
const byte = () => HEX[(Math.random() * 16) | 0] + HEX[(Math.random() * 16) | 0];
const COLS = 6;
const ROWS = 7;
/** Loose bytes in the reduced-motion picture, as fractions of the canvas. */
const STILL_BYTES = [
  [0.1, 0.16],
  [0.2, 0.6],
  [0.3, 0.28],
  [0.78, 0.18],
  [0.87, 0.52],
  [0.7, 0.66],
  [0.12, 0.4],
];

/** A quadratic arc from `a` to `b` that bulges upward; `e` in 0..1. */
function curve(a: Point, b: Point, bend: number, S: number, e: number): Point {
  const cx = (a.x + b.x) / 2 + (bend - 0.5) * S * 0.8;
  const cy = Math.min(a.y, b.y) - S * (0.1 + 0.3 * bend);
  const k = 1 - e;
  return { x: k * k * a.x + 2 * k * e * cx + e * e * b.x, y: k * k * a.y + 2 * k * e * cy + e * e * b.y };
}

/**
 * The signature moment: a file dissolves into hex bytes that stream into an envelope; the flap folds shut, a wax
 * seal stamps it with a τ and a postmark lands. `reverse` plays it for downloads: the seal lifts, the flap opens
 * and the bytes rebuild the file. Decorative only; callers show progress in text. Still under reduced motion;
 * paused offscreen and in hidden tabs. `onLock` gets the seal's centre on screen when it stamps.
 */
export function Seal({ state, progress, reverse = false, className, onLock }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const input = useRef({ state, progress, reverse });
  const locked = useRef(onLock);
  const repaint = useRef(() => {});

  useEffect(() => {
    input.current = { state, progress, reverse };
    repaint.current();
  }, [state, progress, reverse]);

  useEffect(() => {
    locked.current = onLock;
  }, [onLock]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const css = getComputedStyle(canvas);
    const token = (name: string) => css.getPropertyValue(name).trim();
    const color = {
      ink: token("--color-ink"),
      ink3: token("--color-ink-3"),
      paper: token("--color-paper"),
      paper2: token("--color-paper-2"),
      paper3: token("--color-paper-3"),
      wax: token("--color-wax"),
      post: token("--color-post"),
    };
    const mono = token("--font-mono") || "monospace";
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const rows = Array.from({ length: 24 }, () => Array.from({ length: 16 }, byte).join(" "));
    // A download page opens on the sealed envelope, not on one sealing itself.
    const startShut = input.current.reverse && input.current.state === "ready";

    let W = 0;
    let H = 0;
    let raf = 0;
    let last = 0;
    let onScreen = true;
    let seen = "";
    let envU = -1;
    let lid = startShut ? 0 : 1; // the flap: 1 open, 0 shut
    let fill = 0;
    let fileA = 0;
    let waxA = startShut ? 1 : 0; // the seal's presence
    let stamp = startShut ? 1 : 0; // 0..1 while the seal lands; drives its drop and squash
    let markA = startShut ? 1 : 0; // the postmark
    let flash = 0;
    let flashed = false;
    let nextAmbient = 0;
    let nextFlicker = 0;
    let cells: Cell[] = [];
    let bits: Bit[] = [];

    const resetCells = (reversed: boolean) => {
      cells = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const near = reversed ? 1 - c / (COLS - 1) : c / (COLS - 1); // columns nearest the envelope move first
          cells.push({ c, r, text: byte(), t: 0.02 + 0.5 * (1 - near) + 0.46 * Math.random(), st: 0 });
        }
      }
      cells.sort((a, b) => a.t - b.t);
      bits = bits.filter((b) => !b.cell);
    };

    const fit = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width;
      H = rect.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const frame = (now: number, dt: number, still: boolean) => {
      const { state, progress, reverse } = input.current;
      if (state !== seen) {
        if (state === "idle" || state === "ready" || (state === "moving" && seen === "done")) {
          resetCells(reverse);
          flashed = false;
          if (!reverse) stamp = 0;
        }
        seen = state;
      }
      const goal = state === "done" ? 1 : state === "moving" ? progress : 0;
      const ease = (ms: number) => (still ? 1 : 1 - Math.exp(-dt / ms));

      // Layout: the file on the side the bytes come from, the envelope (w by h) on the other.
      const S = Math.min(H * 0.46, W * 0.3);
      const target = reverse ? 0.3 : state === "idle" ? 0.5 : 0.68;
      envU = envU < 0 ? target : envU + (target - envU) * ease(260);
      const ex = W * envU;
      const w = S * 1.3;
      const h = S * 0.84;
      const x0 = ex - w / 2;
      const y0 = H * 0.56 - h / 2;
      const fw = S * 0.8;
      const fh = S;
      const fl = W * (reverse ? 0.74 : 0.26) - fw / 2;
      const ft = H * 0.52 - fh / 2;
      const at = (cell: Cell) => ({
        x: fl + fw * (0.14 + (0.72 * (cell.c + 0.5)) / COLS),
        y: ft + fh * (0.27 + (0.64 * (cell.r + 0.5)) / ROWS),
      });
      const fs = Math.max(7, ((fw * 0.72) / COLS) * 0.52);
      const waxAt = { x: ex, y: y0 + h * 0.62 }; // where the shut flap's tip lands, and the wax goes
      const R = S * 0.14;

      // Move bytes.
      if (still) {
        bits = [];
        for (const cell of cells) cell.st = cell.t < goal ? 2 : 0;
      } else {
        let budget = 3; // at most 3 new bytes a frame, so even a tiny file visibly dissolves
        for (const cell of cells) {
          if (cell.t >= goal || budget === 0) break;
          if (cell.st !== 0) continue;
          cell.st = 1;
          budget--;
          bits.push({ cell, bend: Math.random(), born: now, dur: 650 + Math.random() * 550, text: cell.text });
        }
        if (!reverse && state === "idle" && now > nextAmbient) {
          nextAmbient = now + 260 + Math.random() * 420;
          const side = Math.random() < 0.5 ? -1 : 1;
          const from = { x: W * (0.5 + side * (0.24 + Math.random() * 0.24)), y: H * (0.06 + Math.random() * 0.5) };
          bits.push({ cell: null, from, bend: Math.random(), born: now, dur: 2400 + Math.random() * 1800, text: byte() });
        }
        if (state === "ready" && now > nextFlicker) {
          nextFlicker = now + 140;
          cells[(Math.random() * cells.length) | 0].text = byte();
        }
        bits = bits.filter((b) => {
          if (now - b.born < b.dur) return true;
          if (b.cell) b.cell.st = 2;
          return false;
        });
      }

      const landed = cells.filter((c) => c.st === 2).length / cells.length;
      const launched = cells.filter((c) => c.st !== 0).length / cells.length;
      const shut = reverse ? state === "ready" : state === "done" && !bits.some((b) => b.cell);
      lid += ((shut ? 0 : 1) - lid) * ease(240);
      fill += ((reverse ? 1 - launched : landed) - fill) * ease(200);
      const fileTarget = reverse ? (state === "ready" ? 0.45 : 1) : state === "idle" ? 0 : state === "done" ? 0.3 : 1;
      fileA += (fileTarget - fileA) * ease(300);

      // The wax: stamped once the flap is shut, lifted the moment a download starts.
      const sealed = shut && lid < 0.04;
      if (!reverse && sealed && !flashed) {
        flashed = true;
        stamp = still ? 1 : 0;
        flash = still ? 0 : 1;
        if (!still) {
          const rect = canvas.getBoundingClientRect();
          locked.current?.(rect.left + waxAt.x, rect.top + waxAt.y);
        }
      }
      if (reverse) stamp = 1;
      else if (flashed) stamp = Math.min(1, stamp + (still ? 1 : dt / 420));
      waxA += ((sealed ? 1 : 0) - waxA) * ease(reverse ? 220 : 50);
      markA += ((sealed && stamp >= 1 ? 1 : 0) - markA) * ease(300);
      flash = Math.max(0, flash - dt / 900);

      ctx.clearRect(0, 0, W, H);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const text = (s: string, p: Point, size: number, tint: string, alpha: number) => {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = tint;
        ctx.font = `500 ${size}px ${mono}`;
        ctx.fillText(s, p.x, p.y);
      };
      const stroke = (width: number, tint = color.ink, alpha = 1) => {
        ctx.globalAlpha = alpha;
        ctx.lineWidth = width;
        ctx.strokeStyle = tint;
        ctx.stroke();
      };
      const lw = Math.max(1.5, S * 0.012);

      // The file: a sheet with a folded corner, full of its bytes.
      if (fileA > 0.01) {
        const ear = fw * 0.24;
        ctx.beginPath();
        ctx.moveTo(fl, ft);
        ctx.lineTo(fl + fw - ear, ft);
        ctx.lineTo(fl + fw, ft + ear);
        ctx.lineTo(fl + fw, ft + fh);
        ctx.lineTo(fl, ft + fh);
        ctx.closePath();
        ctx.globalAlpha = fileA;
        ctx.fillStyle = color.paper2;
        ctx.fill();
        stroke(lw, color.ink3, fileA);
        ctx.beginPath();
        ctx.moveTo(fl + fw - ear, ft);
        ctx.lineTo(fl + fw - ear, ft + ear);
        ctx.lineTo(fl + fw, ft + ear);
        stroke(lw, color.ink3, fileA);
        for (const cell of cells) if (cell.st === (reverse ? 2 : 0)) text(cell.text, at(cell), fs, color.ink3, fileA);
      }

      // The flap: open above the envelope (drawn behind it), or folding down over it (drawn last).
      const tip = y0 - h * 0.62 * (2 * lid - 1);
      const flap = () => {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(ex, tip);
        ctx.lineTo(x0 + w, y0);
        ctx.closePath();
        ctx.globalAlpha = 1;
        ctx.fillStyle = color.paper3;
        ctx.fill();
        stroke(lw);
      };
      if (lid > 0.5) flap();

      // The envelope's back, filling with bytes as they arrive.
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x0, y0, w, h, S * 0.03);
      ctx.globalAlpha = 1;
      ctx.fillStyle = color.paper2;
      ctx.fill();
      ctx.clip();
      if (fill > 0.003) {
        const top = y0 + h * (1 - fill);
        const lh = h / 9;
        ctx.fillStyle = color.post;
        ctx.globalAlpha = 0.08;
        ctx.fillRect(x0, top, w, h);
        ctx.globalAlpha = 0.45;
        ctx.font = `${lh * 0.55}px ${mono}`;
        ctx.textAlign = "left";
        for (let i = 0; y0 + h - (i + 0.5) * lh > top + lh * 0.3; i++) {
          ctx.fillText(rows[i % rows.length], x0 + lh * 0.4, y0 + h - (i + 0.5) * lh);
        }
        ctx.textAlign = "center";
        ctx.globalAlpha = 0.9;
        ctx.fillRect(x0, top, w, 1.5);
      }
      ctx.restore();
      ctx.beginPath();
      ctx.roundRect(x0, y0, w, h, S * 0.03);
      stroke(lw);

      // The front: two side folds and the bottom pocket.
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(ex - w * 0.08, y0 + h * 0.56);
      ctx.moveTo(x0 + w, y0);
      ctx.lineTo(ex + w * 0.08, y0 + h * 0.56);
      stroke(lw * 0.8, color.ink, 0.3);
      ctx.beginPath();
      ctx.moveTo(x0, y0 + h);
      ctx.lineTo(ex, y0 + h * 0.44);
      ctx.lineTo(x0 + w, y0 + h);
      ctx.closePath();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = color.paper2;
      ctx.fill();
      stroke(lw);

      // Bytes in flight: airmail blue while moving, wax red at the envelope's mouth. Each drops in (or climbs out)
      // at its own spot along the opening, so they don't pile up on one point.
      for (const b of bits) {
        const t = Math.min(1, (now - b.born) / b.dur);
        const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        const fade = Math.max(0, Math.min(1, t / 0.12, (1 - t) / 0.12));
        const slot = { x: ex + (b.bend - 0.5) * w * 0.5, y: y0 + h * 0.06 };
        if (!b.cell) {
          text(b.text, curve(b.from, slot, b.bend, S, e), 12 * (1 - 0.35 * e), color.post, fade * 0.55);
          continue;
        }
        const p = reverse ? curve(slot, at(b.cell), b.bend, S, e) : curve(at(b.cell), slot, b.bend, S, e);
        const near = reverse ? t < 0.2 : t > 0.8;
        text(b.text, p, fs * (1 + 0.35 * Math.sin(Math.PI * t)), near ? color.wax : color.post, fade);
      }
      if (still && state === "idle") {
        STILL_BYTES.forEach(([u, v], i) => text(rows[i].slice(0, 2), { x: W * u, y: H * v }, 12, color.post, 0.45));
      }
      if (still && state === "moving") {
        const mouth = { x: ex, y: y0 };
        const a = reverse ? mouth : { x: fl + fw, y: ft + fh / 2 };
        const z = reverse ? { x: fl, y: ft + fh / 2 } : mouth;
        for (let i = 1; i < 6; i++) text(rows[i].slice(0, 2), curve(a, z, 0.5, S, i / 6), fs * 1.2, color.post, 0.9);
      }

      if (lid <= 0.5) flap();

      // The wax seal, pressed with a τ: it lands big and squashes flat, or lifts away when reversed.
      if (waxA > 0.01) {
        const k = stamp;
        const drop = 1 + 0.6 * (1 - k) ** 2;
        const squash = Math.sin(Math.PI * k);
        const a = waxA * (reverse ? 1 : Math.min(1, k * 3));
        ctx.save();
        ctx.translate(waxAt.x, waxAt.y - (reverse ? (1 - waxA) * S * 0.25 : 0));
        ctx.scale(drop * (1 + 0.08 * squash), drop * (1 - 0.12 * squash));
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.fillStyle = color.wax;
        ctx.fill();
        ctx.setLineDash([R * 0.2, R * 0.16]);
        ctx.lineWidth = R * 0.28;
        ctx.strokeStyle = color.wax;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.72, 0, Math.PI * 2);
        ctx.globalAlpha = a * 0.4;
        ctx.lineWidth = Math.max(1, R * 0.05);
        ctx.strokeStyle = color.paper;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-R * 0.42, -R * 0.2);
        ctx.lineTo(R * 0.42, -R * 0.2);
        ctx.moveTo(-R * 0.05, -R * 0.2);
        ctx.lineTo(-R * 0.05, R * 0.18);
        ctx.quadraticCurveTo(-R * 0.05, R * 0.42, R * 0.2, R * 0.42);
        ctx.globalAlpha = a;
        ctx.lineWidth = R * 0.15;
        ctx.stroke();
        ctx.restore();
      }

      // The postmark: two rings and wavy cancel lines in airmail blue, top right of the envelope.
      if (markA > 0.01) {
        const r = h * 0.17;
        const cx = x0 + w - r * 1.5;
        const cy = y0 + r * 1.45;
        ctx.lineWidth = Math.max(1, S * 0.008);
        ctx.strokeStyle = color.post;
        ctx.globalAlpha = markA * 0.65;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = markA * 0.4;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.76, 0, Math.PI * 2);
        for (let i = -1; i <= 1; i++) {
          const y = cy + i * r * 0.42;
          ctx.moveTo(cx - r * 3.4, y);
          for (let x = cx - r * 3.4, up = true; x < cx - r * 1.25; x += r * 0.25, up = !up) {
            ctx.quadraticCurveTo(x + r * 0.125, y + (up ? -1 : 1) * r * 0.2, x + r * 0.25, y);
          }
        }
        ctx.stroke();
      }

      // The seal's flash: one wax ring leaving it.
      if (flash > 0) {
        const g = R * (1.2 + 3 * (1 - flash));
        ctx.globalAlpha = flash * 0.7;
        ctx.lineWidth = 2;
        ctx.strokeStyle = color.wax;
        ctx.beginPath();
        ctx.arc(waxAt.x, waxAt.y, g, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      raf = 0;
      frame(now, Math.min(64, now - last), false);
      last = now;
      schedule();
    };
    const schedule = () => {
      if (!raf && onScreen && !document.hidden && !motion.matches) raf = requestAnimationFrame(tick);
    };
    // Where it can't animate (reduced motion, a hidden tab, offscreen), draw the still picture rather than nothing.
    const paint = () => (motion.matches || document.hidden || !onScreen ? frame(performance.now(), 0, true) : schedule());
    const onMotion = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      paint();
    };

    resetCells(input.current.reverse);
    fit();
    paint();
    repaint.current = paint;
    const resized = new ResizeObserver(() => {
      fit(); // resizing clears the canvas, so paint again whether or not the loop is running
      paint();
    });
    resized.observe(canvas);
    const visible = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      schedule();
    });
    visible.observe(canvas);
    document.addEventListener("visibilitychange", schedule);
    motion.addEventListener("change", onMotion);
    return () => {
      cancelAnimationFrame(raf);
      resized.disconnect();
      visible.disconnect();
      document.removeEventListener("visibilitychange", schedule);
      motion.removeEventListener("change", onMotion);
      repaint.current = () => {};
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
}
```

- [ ] **Step 2: Check** — `npx tsc --noEmit` (only this file counts) and `npx eslint src/components/Seal.tsx`.

- [ ] **Step 3 (lead): Review and commit**

---

### Task 4: home page and the step postcards

**Files:**
- Replace: `src/components/Steps.tsx`
- Modify: `src/app/page.tsx` (everything except the `faq` array)

**Interfaces:**
- Consumes: `Logo` (`@/components/Header`), `KineticField`, `Reveal`, `DropZone`, CSS `.stamp`, `.ink-draw`, `.ticker`, `.lift`, `.paper-shadow`, `.step-art`, `.art-*`, `[data-play]`.
- Produces: `Steps()`, named export, no props.

- [ ] **Step 1: Replace `src/components/Steps.tsx` with:**

```tsx
"use client";

import { useInView } from "motion/react";
import { useRef, type CSSProperties } from "react";

const delay = (s: number) => ({ "--d": `${s}s` }) as CSSProperties;

const PIECES: [number, number, string][] = [
  [186, 34, "8 MB"],
  [250, 34, "8 MB"],
  [186, 98, "8 MB"],
  [250, 98, "3 MB"],
];

/** 1: the file is cut into 8 MB pieces, and each one gets a wax seal in turn. */
function Pieces() {
  return (
    <svg viewBox="0 0 320 180" className="h-[180px] w-[320px] max-w-full" fill="none" aria-hidden="true">
      <path
        d="M34 34h60l20 20v96H34z M94 34v20h20"
        className="fill-paper-2 stroke-ink"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M48 70h48 M48 84h52 M48 98h40 M48 112h50 M48 126h36" className="stroke-ink" strokeOpacity="0.3" strokeWidth="1.2" />
      <path d="M126 92H170" className="stroke-ink" strokeWidth="1.4" strokeDasharray="4 5" />
      <path d="M166 86l8 6-8 6" className="stroke-ink" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      {PIECES.map(([x, y, size], i) => (
        <g key={i} transform={`translate(${x},${y})`}>
          <rect
            width="52"
            height="48"
            rx="3"
            className="fill-paper-2 stroke-ink"
            strokeWidth="1.3"
            strokeOpacity={i === 3 ? 0.5 : 1}
            strokeDasharray={i === 3 ? "4 3" : undefined}
          />
          <text x="8" y="30" className="fill-ink-2 font-mono text-[11px]">
            {size}
          </text>
          <circle cx="44" cy="40" r="8" className="art-seal fill-wax" style={delay(i * 0.35)} />
        </g>
      ))}
    </svg>
  );
}

const ROUTES = [
  { d: "M104 88C160 88 170 30 244 30", x: 256, y: 30 },
  { d: "M104 90C170 90 180 72 256 72", x: 268, y: 72 },
  { d: "M104 92C170 92 180 110 256 110", x: 268, y: 110 },
  { d: "M104 94C160 94 170 152 244 152", x: 256, y: 152 },
];

/** 2: sealed pieces travel out along airmail routes, and each storage node lights up as one lands. */
function Storage() {
  return (
    <svg viewBox="0 0 320 180" className="h-[180px] w-[320px] max-w-full" fill="none" aria-hidden="true">
      <g transform="translate(26,64)">
        <rect x="8" y="-10" width="64" height="44" rx="3" className="fill-paper-2 stroke-ink" strokeOpacity="0.5" strokeWidth="1.2" />
        <rect x="4" y="-4" width="64" height="44" rx="3" className="fill-paper-2 stroke-ink" strokeOpacity="0.7" strokeWidth="1.2" />
        <rect y="2" width="64" height="44" rx="3" className="fill-paper-2 stroke-ink" strokeWidth="1.4" />
        <path d="M0 2l32 24 32-24" className="stroke-ink" strokeWidth="1.3" />
        <circle cx="32" cy="26" r="6" className="fill-wax" />
      </g>
      {ROUTES.map((r, i) => (
        <g key={i} style={delay(i * 0.45)}>
          <path d={r.d} className="stroke-post" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="5 5" />
          <path
            d={r.d}
            pathLength={100}
            strokeDasharray="6 100"
            strokeDashoffset={-47}
            className="art-travel stroke-post"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx={r.x} cy={r.y} r="11" className="art-node fill-paper-2 stroke-ink" strokeWidth="1.4" />
        </g>
      ))}
    </svg>
  );
}

/** 3: the link splits at #. The part before it goes up to the server; the key never does. */
function Split() {
  return (
    <svg viewBox="0 0 320 180" className="h-[180px] w-[320px] max-w-full" fill="none" aria-hidden="true">
      <g transform="translate(44,20)">
        <rect width="34" height="40" rx="4" className="fill-paper-2 stroke-ink" strokeWidth="1.4" />
        <path d="M6 12h22" className="stroke-ink" strokeWidth="1.4" />
        <circle cx="17" cy="26" r="2.5" className="fill-ink" />
      </g>
      <text x="90" y="44" className="fill-ink-2 font-mono text-[11px]">
        Sent to the server
      </text>
      <path d="M22 90h260l14 16-14 16H22z" className="fill-paper-2 stroke-ink" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="36" cy="106" r="4" className="stroke-ink" strokeWidth="1.2" />
      <g className="art-lift">
        <path d="M92 86V70" className="stroke-ink" strokeWidth="1.4" strokeDasharray="3 4" />
        <path d="M86 74l6-7 6 7" className="stroke-ink" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        <text x="50" y="110.5" className="fill-ink font-mono text-[12px]">
          /d/7fQx2kLpWm
        </text>
      </g>
      <path d="M150 92v28" className="stroke-ink" strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="2 3" />
      <text x="158" y="110.5" className="fill-wax font-mono text-[12px]">
        #q7Tz9wB3nVx0
      </text>
      <g transform="translate(166,142)">
        <g className="art-key">
          <circle cx="6" cy="6" r="5" className="stroke-wax" strokeWidth="1.5" />
          <path d="M11 6h14M20 6v5M24 6v4" className="stroke-wax" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      </g>
      <text x="198" y="152" className="fill-wax font-mono text-[11px]">
        Never sent
      </text>
    </svg>
  );
}

const steps = [
  {
    title: "Encrypted in your browser",
    tag: "In your browser",
    body: "Your file is cut into 8 MB pieces, and each piece is sealed with AES-256-GCM before it leaves this tab. Its name and type are sealed too.",
    art: <Pieces />,
    tilt: "lg:-rotate-1",
  },
  {
    title: "Stored on Bittensor",
    tag: "On Bittensor",
    body: "Only the sealed pieces are uploaded, straight to Hippius, the storage network on Bittensor subnet 75. TaoBox's own server never handles the file.",
    art: <Storage />,
    tilt: "lg:translate-y-3.5 lg:rotate-[0.6deg]",
  },
  {
    title: "The key lives only in your link",
    tag: "In the link",
    body: "It goes after the # in the link, and browsers never send that part to any server. Whoever has the link can open the file. Nobody else can, including us.",
    art: <Split />,
    tilt: "lg:-rotate-[0.4deg]",
  },
];

/** The three steps of a drop, as postcards. Their pictures play while the cards are on screen. */
export function Steps() {
  const ref = useRef<HTMLOListElement>(null);
  const play = useInView(ref);
  return (
    <ol ref={ref} data-play={play} className="mt-12 grid gap-6 lg:mt-14 lg:grid-cols-3 lg:gap-9">
      {steps.map((step, i) => (
        <li key={step.title} className={`lift paper-shadow rounded-[10px] border border-line bg-paper-2 p-5 sm:p-6 ${step.tilt}`}>
          <div className="step-art flex h-[196px] items-center justify-center overflow-hidden rounded-md border border-line bg-paper">
            {step.art}
          </div>
          <div className="mt-6 flex items-baseline justify-between gap-3">
            <span className="font-display text-2xl text-wax italic">No. {i + 1}</span>
            <span className="font-mono text-[11px] text-ink-3">{step.tag}</span>
          </div>
          <h3 className="mt-2 font-display text-[34px] leading-[1.04]">{step.title}</h3>
          <p className="mt-3.5 leading-relaxed text-ink-2">{step.body}</p>
        </li>
      ))}
    </ol>
  );
}
```

- [ ] **Step 2: Replace the top of `src/app/page.tsx`.** Replace everything above `const faq = [` (the imports, `facts` and `strip`) with:

```tsx
import { Minus, Plus } from "lucide-react";
import { DropZone } from "@/components/DropZone";
import { Header, Logo } from "@/components/Header";
import { Steps } from "@/components/Steps";
import { KineticField } from "@/components/fx/KineticField";
import { Reveal } from "@/components/fx/Reveal";

const facts = ["Free for now", "Up to 2 GB per drop", "Kept for 1, 3 or 7 days", "AES-256-GCM"];

/** Stand-in ciphertext for the postmark band. Server-rendered only, so random is fine: the browser never re-renders it. */
const strip = Array.from({ length: 96 }, () =>
  Math.floor(Math.random() * 256)
    .toString(16)
    .toUpperCase()
    .padStart(2, "0"),
).join(" ");

/** Two rows of wavy cancellation lines across the band (viewBox 0 0 1000 44). */
const WAVES = [12, 32].map((y) => `M0 ${y}q12.5 -8 25 0${" t25 0".repeat(39)}`).join(" ");

/** The hand-inked underline under "only". It draws itself once (`.ink-draw` in globals.css). */
function InkUnderline() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 24"
      preserveAspectRatio="none"
      fill="none"
      className="ink-draw absolute -bottom-[0.14em] left-[-6%] h-[0.22em] w-[112%] stroke-wax"
    >
      <path pathLength={1} d="M4 14C52 5 124 3 196 10" strokeWidth="3.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <path pathLength={1} d="M26 20C84 13 142 13 184 17" strokeWidth="2.2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
```

Keep the `faq` array exactly as it is.

- [ ] **Step 3: Replace the `Home` component** (from `export default function Home()` to the end of the file) with:

```tsx
export default function Home() {
  return (
    <>
      <Header />
      <main>
        <section className="relative isolate">
          <KineticField className="-z-10" />
          <div className="mx-auto flex w-full max-w-7xl flex-col items-center px-4 pt-14 pb-12 text-center sm:px-6 sm:pt-20 lg:px-10 lg:pt-24 lg:pb-16">
            <p className="flex items-center gap-2.5 font-mono text-xs tracking-[0.06em] text-ink-3 sm:text-[13px]">
              <span aria-hidden="true" className="h-px w-7 bg-ink-3" />
              Encrypted in your browser
              <span aria-hidden="true" className="h-px w-7 bg-ink-3" />
            </p>
            <h1 className="mt-5 max-w-[1120px] font-display text-[clamp(3.5rem,9vw,7.25rem)] leading-[0.94] tracking-[-0.025em] sm:mt-6">
              Send files{" "}
              <span className="relative inline-block text-wax italic">
                only
                <InkUnderline />
              </span>{" "}
              your recipient can open.
            </h1>
            <p className="mt-8 max-w-[640px] text-[17px] leading-relaxed text-ink-2 sm:mt-10 sm:text-xl">
              Your browser encrypts the file before it leaves this tab. TaoBox stores only the sealed bytes, on
              Bittensor, and the key lives in the link you send.
            </p>
            <ul className="mt-7 flex flex-wrap justify-center gap-2.5 sm:mt-9 sm:gap-3.5">
              {facts.map((fact, i) => (
                <li key={fact} className="stamp">
                  <span className={`px-3 py-2 font-mono text-xs sm:px-3.5 sm:text-[13px] ${i === 0 ? "text-wax" : i === 3 ? "text-post" : ""}`}>
                    {fact}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="mx-auto w-full max-w-[1016px] px-4 pb-16 sm:px-6 lg:pb-24">
            <DropZone />
          </div>
        </section>

        <div aria-hidden="true" className="border-y border-line bg-paper-3">
          <div className="mx-auto flex max-w-7xl flex-col gap-2.5 px-4 py-4 sm:flex-row sm:items-center sm:gap-7 sm:px-6 sm:py-5 lg:px-10">
            <div className="flex shrink-0 items-center gap-3.5">
              <svg viewBox="0 0 56 56" fill="none" className="hidden size-14 stroke-ink sm:block">
                <circle cx="28" cy="28" r="25" strokeOpacity="0.5" strokeWidth="1.3" />
                <circle cx="28" cy="28" r="18" strokeOpacity="0.3" />
                <path d="M22 24h12M27.3 24v6.6q0 3 3 3" strokeOpacity="0.6" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <p className="font-mono text-xs text-ink-2 sm:text-[13px]">What the storage network sees</p>
            </div>
            <div className="relative h-9 min-w-0 flex-1 overflow-hidden sm:h-11">
              <svg viewBox="0 0 1000 44" preserveAspectRatio="none" fill="none" className="absolute inset-0 size-full stroke-ink/20">
                <path d={WAVES} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
              </svg>
              <p className="ticker absolute inset-y-0 left-0 items-center font-mono text-[13px] tracking-[0.04em] whitespace-nowrap text-post sm:text-sm">
                <span className="pr-3">{strip}</span>
                <span className="pr-3">{strip}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10">
          <Reveal>
            <section aria-labelledby="how" className="pt-20 pb-6 sm:pt-28">
              <h2 id="how" className="font-display text-[clamp(2.75rem,6vw,4.5rem)] leading-none tracking-[-0.02em]">
                How a drop works
              </h2>
              <Steps />
            </section>
          </Reveal>

          <Reveal>
            <section aria-labelledby="faq" className="grid gap-10 py-20 sm:py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
              <div>
                <h2 id="faq" className="font-display text-[clamp(2.75rem,6vw,4.5rem)] leading-none tracking-[-0.02em]">
                  Questions
                </h2>
                <p className="mt-5 max-w-[300px] leading-relaxed text-ink-2">Straight answers about what TaoBox can and can’t see.</p>
              </div>
              <div className="border-t-[1.5px] border-ink">
                {faq.map(({ q, a }) => (
                  <details key={q} className="group border-b border-line py-6">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-6 rounded-md font-display text-[clamp(1.5rem,2.4vw,1.875rem)] leading-tight [&::-webkit-details-marker]:hidden">
                      {q}
                      <Plus className="mt-1.5 size-5 shrink-0 text-ink-3 group-open:hidden" aria-hidden />
                      <Minus className="mt-1.5 hidden size-5 shrink-0 text-wax group-open:block" aria-hidden />
                    </summary>
                    <p className="mt-3.5 max-w-[720px] text-[17px] leading-relaxed text-ink-2">{a}</p>
                  </details>
                ))}
              </div>
            </section>
          </Reveal>
        </div>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-ink-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
          <p>TaoBox stores sealed drops on Hippius, Bittensor subnet 75. No analytics, no third-party scripts.</p>
          <p className="flex items-center gap-2.5 font-display text-xl text-ink">
            <Logo className="size-6" />
            TaoBox
          </p>
        </div>
      </footer>
    </>
  );
}
```

- [ ] **Step 4: Check** — `npx tsc --noEmit` (only this task's files count) and `npx eslint src/components/Steps.tsx src/app/page.tsx`. `git diff src/app/page.tsx` must show the `faq` array unchanged.

- [ ] **Step 5 (lead): Review and commit**

---

### Task 5: the drop card

**Files:**
- Replace: `src/components/DropZone.tsx`

**Interfaces:**
- Consumes: `Seal` (unchanged API), `ripple` (`./fx/KineticField`), `Decrypt` (`./fx/Decrypt`), `Logo` (`./Header`), `CopyButton`, `primary` / `secondary` (`./ui`), CSS `.airmail`, `.airmail-march`, `.paper-shadow`, `.stamp`, `.stripes`.
- The component's logic (state, `pick`, `signInFirst`, `send`, the drag handlers, the beforeunload guard) is unchanged; only its markup changes.

- [ ] **Step 1: Replace `src/components/DropZone.tsx` with:**

```tsx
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
      className={`airmail paper-shadow min-w-0 text-left transition-[translate] ${sending ? "airmail-march" : ""} ${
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
                  You didn&rsquo;t unlock your drop list, so TaoBox can&rsquo;t show this link again. Copy it now.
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
```

- [ ] **Step 2: Check** — `npx tsc --noEmit` (only this file counts) and `npx eslint src/components/DropZone.tsx`. Diff the logic above the `return` against the old file: it must be unchanged apart from the `[base, key]` line.

- [ ] **Step 3 (lead): Review and commit**

---

### Task 6: download page and My drops

**Files:**
- Modify: `src/app/d/[id]/page.tsx`, `src/app/drops/page.tsx`

**Interfaces:**
- Consumes: `KineticField`, `Decrypt`, `Seal`, `primary` / `secondary` / `danger`, CSS `.airmail`, `.airmail-march`, `.paper-shadow`, `.lift`, `.stripes`.

- [ ] **Step 1: `src/app/d/[id]/page.tsx` imports.** Delete the line `import { Glow } from "@/components/fx/Glow";`.

- [ ] **Step 2: The `Message` headline.** Replace:

```tsx
      <h1 className="chrome-text max-w-4xl font-display text-[clamp(2rem,7vw,4.25rem)] leading-[1.05] font-bold tracking-[-0.02em]">
```

with:

```tsx
      <h1 className="max-w-4xl font-display text-[clamp(2.5rem,7vw,4.75rem)] leading-[1.02] tracking-[-0.02em]">
```

- [ ] **Step 3: The `Ready` return.** Replace the whole `return (...)` of `Ready` (from `  return (` followed by `    <main className="relative isolate -mt-16 pt-16">` through its matching `  );`) with:

```tsx
  return (
    <main className="relative isolate">
      <KineticField className="-z-10" />
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center lg:gap-14 lg:px-10 lg:py-20">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(3rem,7vw,5.5rem)] leading-[0.95] tracking-[-0.02em]">
            Someone sent you a <span className="text-wax italic">file</span>.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-2">
            It was encrypted before upload, and it&rsquo;s decrypted here, in your browser. TaoBox never sees the file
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
```

- [ ] **Step 4: The report textarea.** Replace:

```tsx
            className="block w-full rounded-2xl border border-line-bright bg-void px-4 py-3 text-sm text-ink placeholder:text-ink-3 focus:border-acid"
```

with:

```tsx
            className="block w-full rounded-lg border-[1.5px] border-line-bright bg-paper px-4 py-3 text-sm text-ink placeholder:text-ink-3 focus:border-post"
```

- [ ] **Step 5: `src/app/drops/page.tsx`**, five replacements:

1. `<h1 className="chrome-text font-display text-[clamp(3rem,12vw,7.5rem)] leading-[0.95] font-bold tracking-[-0.03em]">` becomes `<h1 className="font-display text-[clamp(3.5rem,12vw,7.5rem)] leading-[0.95] tracking-[-0.03em]">`.
2. `<div className="mt-3 h-2 overflow-hidden rounded-full bg-void-3" aria-hidden>` becomes `<div className="mt-3 h-2.5 overflow-hidden rounded-full bg-paper-3" aria-hidden>`, and the `className="h-full rounded-full bg-acid"` right below it becomes `className="stripes h-full rounded-full"`.
3. `<KeyRound className="size-4 shrink-0 text-volt" aria-hidden />` becomes `<KeyRound className="size-4 shrink-0 text-post" aria-hidden />`.
4. In `RowProps`, `opened: { name: string; link: string } | undefined;` becomes `opened: Opened[string] | undefined;`.
5. In `Row`, the exit `transition: { delay: 0.5, duration: 0.35 }` becomes `transition: { delay: opened ? 0.5 : 0, duration: 0.35 }` (a locked row has no name to dissolve), and `<p className="truncate font-display font-semibold">` becomes `<p className="truncate font-display text-xl leading-tight">`.

- [ ] **Step 6: Check** — `npx tsc --noEmit` (only these files count) and `npx eslint "src/app/d/[id]/page.tsx" src/app/drops/page.tsx`. Both files must no longer contain `chrome-text`, `void`, `acid`, `volt`, `font-bold`, `font-semibold` or `Glow`.

- [ ] **Step 7 (lead): Review and commit**

---

## Phase 2: lead

### Task 7: cleanup, checks, final review, push

- [ ] **Step 1:** Delete `src/components/fx/Glow.tsx` (nothing imports it after Tasks 4 to 6): `git rm src/components/fx/Glow.tsx`.
- [ ] **Step 2: Leftovers.** `grep -rnE "(bg|text|border|fill|stroke|ring|shadow|outline|placeholder|divide|from|to|via)-(void|acid|volt)|--color-(void|acid|volt)|chrome-text|font-(bold|semibold)|\b(beam|sweep|glass-on-scroll|Glow)\b" src/app src/components` must print nothing (the word "sweep" in `src/app/api` and `src/lib` is the expiry cron and is excluded).
- [ ] **Step 3: Static checks.** `npx tsc --noEmit && npx eslint src scripts && node scripts/fx-check.ts && node scripts/crypto-check.ts && node scripts/server-check.ts`.
- [ ] **Step 4: End to end.** Dev server via preview_start `taobox-dev` (:3200), `docker compose up -d`, `node scripts/e2e-check.ts --keep`.
- [ ] **Step 5: Browser pass.** Home, the kept download link and `/drops` (signed out), at 1280 and 360 wide:
  - no horizontal scroll, no console errors besides the 401 from `/api/auth/me`;
  - the lines bend and ripple, the underline draws, the step pictures play, the name decrypts, and the drop card and stage look like the mockup;
  - idle check: the field's `clearRect` count doesn't grow with the pointer still;
  - screenshots.
- [ ] **Step 6: Final review** (opus) of the whole branch, including a forced reduced-motion headless run with its probe files kept outside the repo; one fix wave if needed; then `git push -u origin ui-motion`.
