# TaoBox UI motion redesign

Date: 2026-09-30. Branch: `ui-motion`. Approved in chat (approach 1, "Kinetic field").

## Goal

Make TaoBox look different and catchier, with much more animation, without changing its identity, copy or flows.

## Agreed constraints

- Keep the "Sealed matter" tokens (void, ink, acid, volt, ok, danger) and fonts (Unbounded, Geist, Geist Mono). No raw hex in components.
- All three pages: home gets the full redesign; `/d/[id]` and `/drops` get the shared pieces.
- Every effect is tied to something real: data moving, something being decrypted, the pointer.
- One canvas per screen animates continuously: the Seal. KineticField draws frames only while the pointer moves or a
  ripple runs. CSS loops (beam, strip) are compositor-cheap; the step pictures play only while on screen.
- Reduced motion: still frames, final text at once, no beams, strip, sweeps or reveals. Touch: tap ripples, no hover glow.
  Canvases pause offscreen and in hidden tabs; device pixel ratio capped at 2.
- Keep the Seal animation, all copy (only short labels added for new pieces), and the upload, download and delete flows.
  Nothing in `src/lib/**` changes.
- No new packages. `motion` (already installed) for reveals and lists; CSS for beams, sweeps and the strip.
- AGENTS.md rules still hold: React 19 lint (no sync setState in effects, no ref reads in render), CSP unchanged
  (no external images, fonts, videos or iframes), voice rules.
- Ship on `ui-motion`, push; the user merges.

## Sources from 21st.dev (pulled 2026-09-30, free tier)

| 21st component | Author | id | Becomes |
|---|---|---|---|
| Kinetic Grid | satoriui | 18254 | `src/components/fx/KineticField.tsx` |
| Glowing Effect | Aceternity (manuarora700) | 1567 | `src/components/fx/Glow.tsx` |

Both are adapted: tokens instead of hex, no `cn` helper, the rules above.

## Building blocks: `src/components/fx/`

- **KineticField** `<KineticField className? />`: a transparent canvas that fills its positioned parent. A warped grid of
  lines and nodes bends toward a mouse or pen pointer, with a violet glow near it (touch moves don't warp, so scrolling
  stays calm). A click or tap inside it sends a violet ripple.
  `ripple(clientX, clientY)` (exported) sends an acid ripple through every mounted field; the lock moment uses it.
  Stops its frame loop when settled. Still frame under reduced motion. The static dot texture is CSS, not canvas.
  Its bottom edge fades out with a mask.
- **Glow** `<Glow />`: placed inside a `relative` rounded card. A border arc follows the pointer, volt into acid.
  Only on `(hover: hover) and (pointer: fine)`. Jumps instead of easing under reduced motion.
- **Decrypt** `<Decrypt text mode? className? />`: cipher-glyph text effects, run on mount and whenever `mode` or
  `text` changes, about 0.8 s:
  - `resolve` (default): starts as glyphs and resolves left to right. For text that appears when it is decrypted
    (the download page name, names in My drops). The first painted frame is already glyphs (layout effect).
  - `wave`: starts and ends readable; a short band of glyphs sweeps left to right. For server-rendered text (the
    home headline), so there's no flash of plain text before hydration.
  - `dissolve`: turns into glyphs right to left and stays that way. For a drop that is being deleted.

  Letters scramble to letters and digits to digits; spaces and punctuation stay, so lines barely reflow. Screen readers
  get the real text only (the animated copy is `aria-hidden`). Reduced motion: final text at once (`dissolve` included).
  The DOM is written directly from the frame loop, not through React state.
- **Reveal** `<Reveal>`: fades a block in and lifts it 16 px, once, when it scrolls into view (`motion` `whileInView`).
  No movement under reduced motion.
- **CSS in `globals.css`**: `.beam` (a light that runs around a card's border; acid and faster variants), `.sweep`
  (light sweep across a button on hover), `.ticker` (scrolling strip), animated `<details>` open and close where
  supported, and the header's glass-on-scroll. All off under reduced motion.

## Seal

One addition: an optional `onLock(x, y)` prop, called once when the lock flash starts, with the box centre in viewport
coordinates. Nothing else in the Seal changes.

## Pages

**Home**
- Header: sticky; transparent at the top, blurred glass with a bottom rule once scrolled.
- Hero: fills the first screen (`min-h-[calc(100svh-4rem)]`) over a KineticField. Left: the headline via Decrypt
  `wave` (keeps `chrome-text`), the first paragraph, then the "Free for now" paragraph as four chips with the same
  words: "Free for now", "Up to 2 GB per drop", "Kept for 1, 3 or 7 days", "AES-256-GCM".
  Right: DropZone.
- Strip under the hero: label "What the storage network sees", then scrolling hex bytes. The home page is a server
  component, so plain random bytes are fine: nothing re-renders them in the browser.
- How a drop works: three cards with Glow, each with a small inline SVG loop that plays only while on screen:
  1. a file splits into 8 MB pieces and each piece gets a lock;
  2. the pieces travel along lines to storage;
  3. the example link splits at `#`: the left part goes to a server, the key part stays behind in acid.
- Questions: answers slide open. Sections use Reveal.

**DropZone** (shell only, logic untouched)
- The card gets Glow and a beam: violet and slow at rest; acid while a file is dragged over it or uploading, and faster
  while uploading.
- Seal `onLock` calls `ripple(x, y)`.
- Primary buttons get the sweep through `primary` in `src/components/ui.ts`.

**Download page `/d/[id]`**
- KineticField behind the page. The info card gets Glow. The file name uses Decrypt and plays when the name is
  actually decrypted. The Seal stage gets more room.

**My drops `/drops`**
- Rows slide in one after another (first 12 staggered, the rest at once). Names use Decrypt `resolve` when the drop
  list unlocks. A deleted drop's name uses `dissolve` (via `motion`'s presence hooks) while its row collapses.

## Out of scope

Copy rewrites, new routes, changes in `src/lib/**`, new packages, a light theme, sound.

## Verification

- `npx tsc --noEmit`, `npx eslint src`, `node scripts/crypto-check.ts`, `node scripts/server-check.ts`,
  `node scripts/e2e-check.ts` (dev server on :3200, local S3 via `docker compose up -d`).
- Browser pane: `/`, a real `/d/[id]` (from `e2e-check --keep`), `/drops`, each at 1280 and 360 wide: no horizontal
  scroll, no console errors, screenshots.
- Idle check: with the pointer still, KineticField's frame loop is stopped.
