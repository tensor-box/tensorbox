# TaoBox "Sealed post" redesign

Date: 2026-09-30. Branch: `ui-motion`. Replaces the look of `2026-09-30-ui-motion-design.md`; its effect mechanics
(frame loops, reduced motion, pausing, `ripple`, Decrypt, Reveal) carry over.

Approved mockup (private canvas): https://claude.ai/artifact/75963Zknruw6ymxJ3coqTe. The artboards are copied in
`2026-09-30-sealed-post-mockup/` (`Main.dc.html` home desktop, `Phone.dc.html` home phone, `Seal.dc.html` the drop in
three moments). They are the visual reference; this spec wins where they differ.

## Why

The ui-motion look matched infernoai.live: a wide heavy display face (Unbounded; Inferno uses Anybody 900), a near-black
page, pill buttons, a τ-in-a-rounded-square logo, and a split hero with a dark card on the right. Only the accent colour
differed.

## Identity

- **Light paper only** (no dark mode for now).
- **Tokens** (`@theme` in `src/app/globals.css`), replacing void, acid and volt:

  | Token | Value | Use |
  |---|---|---|
  | `paper` | `#f4eee3` | page |
  | `paper-2` | `#fbf8f1` | cards, envelope |
  | `paper-3` | `#efe7d8` | bands, flaps, insets |
  | `line` | `rgb(30 34 51 / 0.14)` | hairlines |
  | `line-bright` | `rgb(30 34 51 / 0.3)` | stronger rules, perforations |
  | `ink` | `#1e2233` | text, strokes, primary buttons |
  | `ink-2` | `#4e5263` | supporting text |
  | `ink-3` | `#62667a` | captions (4.5:1 on paper) |
  | `wax` | `#a8261e` | the seal, the key, the one highlight per view |
  | `post` | `#1f3a93` | airmail blue: moving things, progress, links, focus |
  | `ok` | `#2e6b45` | success text |
  | `danger` | `#af3a0b` | errors, always as words |

- **Type**: Instrument Serif (400 and italic, via `next/font/google`; never bold) for headings; Geist for body and UI;
  Geist Mono for bytes, ids, sizes and small labels.
- **Logo**: a wax seal pressed with a τ (drawn with strokes, no font), in the header, footer and sealed state; the
  favicon becomes the same seal (`src/app/icon.svg`, replacing the default `favicon.ico`).
- **Shapes**: 7px-radius rectangular buttons (no pills); 10 to 16px card radii; dashed perforated borders for stamps and
  labels; airmail-stripe frames for the drop card and the download stage.

## Copy

All existing copy stays, except these approved changes and additions:
- "Drop a file into the box" becomes "Drop a file into the envelope".
- "Keep this tab open until the box locks." becomes "Keep this tab open until the envelope is sealed."
- New: "Only ciphertext leaves your device" (under the choose button), "Straight answers about what TaoBox can and can't
  see." (beside Questions), step tags "In your browser", "On Bittensor", "In the link".
- Kept from ui-motion: "What the storage network sees", the fact stamps "Free for now", "Up to 2 GB per drop", "Kept for
  1, 3 or 7 days", "AES-256-GCM", and the step 3 picture labels "Sent to the server", "Never sent".

## Effects

- **KineticField**: ruled letter-paper lines in airmail blue (40px apart, 32px on narrow screens) that bend toward a mouse
  or pen; a click or tap sends an airmail-blue ring; `ripple(x, y)` sends a wax ring (the envelope being sealed). No grid,
  no nodes, no dot texture. Same frame-loop rules as before (idle stop, offscreen and hidden-tab pause, still under
  reduced motion).
- **Airmail frame** (replaces the beam): red and blue diagonal stripes around the drop card and the download stage. Still
  at rest; the stripes march only while a file uploads or downloads, by transforming a pseudo-element (compositor work,
  not a main-thread repaint). Off under reduced motion.
- **Press** (replaces the sweep): primary buttons sit on a 4px ink ledge and sink 3px while pressed.
- **Lift** (replaces Glow): cards rise 2px with a deeper shadow on hover, mouse and trackpad only; none under reduced
  motion.
- **Ink underline**: under the headline's italic *only*, two strokes draw themselves once on load; drawn at once under
  reduced motion. The headline no longer uses Decrypt.
- **Postmark band** (replaces the strip): a paper-3 band with wavy cancellation lines and the scrolling bytes in airmail
  blue; the whole band is decorative (`aria-hidden`).
- **Step pictures**: ink line drawings with wax accents, playing while on screen: each 8 MB piece gets a wax seal in
  turn; pieces travel along airmail routes and each storage node flashes wax as one lands; the link's left part lifts
  toward the server while the key stays and its key icon wiggles.
- **The Seal is the envelope**: the file (a sheet full of hex bytes) streams into an open envelope, whose back fills with
  bytes; when the drop completes the flap folds down, a wax seal with a τ stamps onto its tip (lands large, squashes,
  settles), a wax ring flashes, a postmark fades in, and `onLock` fires with the seal's centre (not on still frames).
  Reversed for downloads: the sealed envelope waits; when the download starts the seal lifts away and fades, the flap
  opens and the bytes rebuild the file. Idle: bytes drift into the open envelope. Still frames under reduced motion.
- **Decrypt**: file names on the download page and in My drops (`resolve`), deleted drops (`dissolve`), and the key part
  of a fresh link in the sealed state (`resolve`). Not on headlines.
- **Reveal**: unchanged, plus sections show with JavaScript off (`@media (scripting: none)`).
- **Removed**: Glow, the beam, the sweep, the glass header, `.chrome-text`.

## Pages

**Header**: sticky, paper at 90% with a light blur and a hairline rule; wax seal logo and "TaoBox" in serif; "My drops"
and an ink-outline "Sign in".

**Home** (centred, editorial; see `Main.dc.html` and `Phone.dc.html`):
- Hero over the ruled lines: a mono kicker between two short rules ("Encrypted in your browser"), the serif headline
  with the wax italic *only* and its ink underline, the first paragraph, and the four fact stamps.
- The drop card below it, centred, up to 1000px wide in an airmail frame. On large screens it has two columns (the
  envelope stage, then the controls); below that, one column.
- The postmark band.
- "How a drop works": three postcards ("No. 1", "No. 2", "No. 3" in wax italic, plus a mono tag) with a slight
  hand-placed tilt on large screens.
- "Questions": the title and side note on the left and the list on the right on large screens; serif questions, a plus
  that turns into a wax minus when open.
- The footer text beside the small seal and wordmark.

**Drop card states** (see `Seal.dc.html`):
- **Empty**: the serif title, the size line, "Choose a file" and the ciphertext line.
- **Ready**:
  - the file icon, the name in serif and the size in mono;
  - a round remove button;
  - expiry as stamps (the checked one filled wax);
  - the download limit field;
  - the unlock note in an airmail-blue tint;
  - the upload buttons.
- **Uploading**: the name, "Encrypting and uploading" with the percent in airmail blue, an airmail-striped progress bar,
  and the keep-open line. The frame marches.
- **Sealed**:
  - "Sealed and stored" in wax serif beside the seal mark, then the name and size;
  - "Your link" as a postage label: perforated stamp border, mono, the key part in wax, one click selects it all;
  - "Copy link" and "Send another file";
  - the expiry and recoverability lines.

  Dragging a file over the card raises it slightly and draws a dashed wax outline around it.

**Download page**:
- The ruled lines sit behind the ready view.
- The serif headline has a wax italic *file*.
- The info card is paper, lifts on hover, and shows the decrypting name with long names wrapping.
- The stage sits in an airmail frame that marches while downloading.
- Error and loading states stay plain.

**My drops**: a serif title, an airmail-striped usage bar, a post-blue key icon, serif names (no bold), and the same
motion as ui-motion.

## Carried over from the ui-motion final review

- The drop card clamps its width (`min-w-0`) so long file names can't widen it past the screen.
- The beam's always-on main-thread animation is gone (the airmail frame only animates while data moves).
- `details` keeps focus rings whole (`overflow-clip-margin`).
- Deep links land below the sticky header (`scroll-padding-top`).
- The strip and the step 3 picture are `aria-hidden`.
- No-JS readers see Reveal sections.
- The download page's long file names wrap.
- The field's first frame after idle eases normally.
- fx-check pins resolve and dissolve direction.
- My drops: locked rows fold without the dissolve delay, and `RowProps` reuses `Opened`.

## Constraints

- No new packages (`next/font/google` is part of Next). Tokens only: no raw hex in components (the favicon SVG is an
  asset).
- CSP unchanged; nothing loads from another origin at runtime.
- React 19 lint rules; `src/lib/**` untouched; flows and logic unchanged.
- Reduced motion: every loop off, final frames shown.

## Verification

- `npx tsc --noEmit`, `npx eslint src scripts`, `node scripts/fx-check.ts`, `crypto-check.ts`, `server-check.ts`,
  `e2e-check.ts --keep`.
- No old token or removed-class names left in `src/app` or `src/components`.
- Browser pass: home, a real download page and `/drops` (signed out) at 1280 and 360 wide.
  - No horizontal scroll and no console errors besides the expected 401.
  - The lines bend and ripple.
  - The underline draws.
  - The pictures play while on screen.
  - The name decrypts.
  - Idle check: the field draws no frames while the pointer is still.
  - Screenshots of each page.
- Reduced motion checked with a forced-flag headless run (probe files outside the repo).
