<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## tensorBox conventions

**Product.** tensorBox: private file drops stored on Bittensor. The browser encrypts a file before upload; only
ciphertext reaches Hippius (Bittensor subnet 75, S3-compatible); the file key lives only in the link, after
`#`. Wallet sign-in (Sign-In with Ethereum, Base 8453) to drop, list and delete your drops. Spec:
`docs/superpowers/specs/2026-09-30-taobox-design.md`. Plan: `docs/superpowers/plans/2026-09-30-taobox-v1.md`.
Write the name as "tensorBox" (lowercase t, even at the start of a sentence). Only the header and footer mark
show it as τensorBox, through `Wordmark` in `src/components/Header.tsx`; the logo is a wax seal pressed with a cube.

**Security rules (never break).**
- The server must never receive, log or store a file key, a vault key or plaintext. Only ciphertext, sizes and times.
- Never put secrets or keys in URLs except the file key in the fragment (`#`). No analytics or third-party scripts.
- Storage credentials stay server-side; browsers only get short-lived pre-signed URLs.
- Money and limits are enforced on the server (quota, sizes, expiry), never trusted from the browser.

**Stack.** Next.js 16.3 (App Router, Turbopack), React 19.2, TypeScript, Tailwind v4 (tokens in
`src/app/globals.css` `@theme`), `motion` (`motion/react`), `lucide-react`, `viem` 2 (SIWE), `postgres`
(Neon on Vercel) and `@electric-sql/pglite` (local), `aws4fetch` (S3 SigV4 pre-signing). WebCrypto for all
crypto (browser and Node 22). Don't add dependencies without the lead.

**Theme "Sealed post".** Warm paper, ink, a wax seal and airmail stripes: the file goes into an envelope, gets
sealed, and the link is its postage label. Light only. Surfaces `bg-paper`, `bg-paper-2` (cards), `bg-paper-3`
(bands, insets); rules `border-line`, `border-line-bright`; text `text-ink`, `text-ink-2`, `text-ink-3`.
Accents: `wax` (wax red: the seal, the key, the one highlight per view), `post` (airmail blue: things that move,
progress, links, focus), `ok`, `danger` (vermilion, always as words). Never raw hex in components.
`font-display` (Instrument Serif, 400 and italic; never bold it) for headings, `font-sans` (Geist) for body and
UI, `font-mono` (Geist Mono) for bytes, ids, sizes and small labels. Buttons are 7px-radius rectangles, not
pills: `primary` (ink, presses in like a stamp), `secondary` (ink outline), `danger`. Component classes in
`globals.css`: `.stamp` (perforated chip; a radio's `:checked + .stamp` fills wax), `.airmail` (+ `.airmail-march`
only while data moves), `.stripes`, `.paper-shadow`, `.lift`, `.press`, `.tnum`. Single-use: `.ink-draw` (the
headline underline; its paths need `pathLength="1"`), `.ticker` (the postmark band's bytes), `.step-art` with
`.art-*` (the step pictures; they play while an ancestor has `data-play="true"`). Motion must mean something (bytes
moving = data moving). Always respect `prefers-reduced-motion` with a static fallback.

**Effects** live in `src/components/fx/`: `KineticField` (ruled letter-paper lines that bend toward the pointer;
call `ripple(x, y)` for real events, like the envelope being sealed), `Decrypt` (`resolve` for text shown the
moment it's decrypted or created, like file names and a new link's key; `dissolve` for deletions; not for
headlines) and `Reveal` (fade in once on scroll). The Seal (`src/components/Seal.tsx`) is the envelope. Only one
canvas per screen animates continuously (the Seal); everything else moves on an event or while on screen, and all
of it goes still under reduced motion.

**Voice.** Plain and direct, sentence case. Say what's true: "Encrypted in your browser", never
"military-grade". No arrows appended to button text, no middle-dot meta strings.

**React 19 lint.** No synchronous setState inside `useEffect`, no ref reads during render. Use event
handlers, `useSyncExternalStore` or derived state.

**Shared files (lead only).** `src/app/layout.tsx`, `src/app/globals.css`, `src/lib/api.ts` (API contract),
`package.json`, `next.config.ts`, `AGENTS.md`. Request changes instead of editing.

**Verify.** `npx tsc --noEmit` and `npx eslint <your paths>`; `node scripts/<name>-check.ts` for self-checks.
Parallel agents must not run `next dev` or `next build`.
