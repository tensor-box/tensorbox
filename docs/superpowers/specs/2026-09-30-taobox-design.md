# TaoBox: design (v1)

**In one line:** private file drops. Your browser encrypts the file, TaoBox stores only the encrypted
bytes on Bittensor, and only someone with your link can open it.

## Agreed with the user

- A standalone product, not part of Inferno: its own name, brand, repo and deploy.
- Product: encrypted file drops ("WeTransfer that can't see your files").
- Storage: Bittensor, through Hippius (subnet 75), the only live storage subnet today
  (docs/research/2026-09-28-bittensor-landscape.md §1).
- Accounts: sign in with a wallet.
- Look: a bold, "crazy" theme, built from 21st.dev component references.

## Defaults assumed (say if any should change)

- v1 is free per wallet: a drop holds up to 2 GB, and a wallet can have 5 GB of live drops at once.
- A drop expires after 1, 3 or 7 days (7 by default) and can stop after a set number of downloads.
- Anyone with the link can download; only the owner's wallet can list or delete its drops.
- Paying for bigger or longer drops (USDC or TAO on Base) comes in v2.
- Sign-in uses Sign-In with Ethereum on Base (chain 8453). Any EVM wallet works.

## How a drop works

**Upload (owner's browser)**
1. Make a random 256-bit file key. Derive two keys from it with HKDF: one for the data, one for the metadata.
2. Encrypt the file in 8 MiB chunks with AES-256-GCM (WebCrypto). Each chunk's nonce is its index
   (11 bytes, big-endian) plus a last-chunk flag (1 byte), the STREAM construction `age` uses, so
   chunks can't be reordered, dropped or cut short without failing to decrypt.
3. Encrypt the metadata (file name, type, size) with the metadata key.
4. Ask the server for the drop: it checks the wallet's quota, makes an id and returns pre-signed
   upload URLs, one per chunk. The browser uploads the ciphertext straight to Hippius.
5. The server saves the drop's row: id, owner, size, chunk count, expiry, download limit,
   the encrypted metadata, and the file key wrapped for the owner (below).
6. The link is `https://<site>/d/<id>#<file key>`. Everything after `#` stays in the browser.

**Owner's copy of the key.** To list names and re-copy links later, the owner's browser wraps the
file key with a vault key. The vault key comes from the wallet signing a fixed message
("TaoBox vault key v1"), hashed through HKDF, and is kept in memory only. Most wallets sign a fixed
message the same way every time; smart-contract wallets may not. In that case old names can't be
shown, but the links still work.

**Download (recipient's browser)**
1. Read the key from `#`, fetch the drop's encrypted metadata, and show the name and size.
2. On "Download", get pre-signed download URLs, fetch the chunks from Hippius and decrypt them.
3. Chrome and Edge write straight to disk (File System Access API), so size is no problem. Other
   browsers build the file in memory, which is fine up to about 1 GB; above that the page says to use
   Chrome or Edge.
4. The server counts the download, and deletes the drop when it reaches its limit.

**Expiry.** A cron job deletes expired drops' chunks from Hippius, then their rows.

**Abuse.** Every download page has "Report this drop". An admin can delete a reported drop without
reading it. Limits: the per-wallet quota, and per-IP rate limits on creating drops and download URLs.

## Architecture

| Part | Choice |
|---|---|
| App | Next.js (App Router, TypeScript), Tailwind v4, `motion`, deployed on Vercel |
| Wallet | viem, Sign-In with Ethereum, a signed session cookie |
| Database | Postgres (Neon on Vercel, PGlite locally): wallets' drops, sign-in nonces, reports |
| Storage | One Hippius S3 bucket, objects at `drops/<id>/<chunk>`; keys live on the server only |
| Jobs | A Vercel cron for expiry |

Tables: `drops (id, owner, size_bytes, chunk_count, chunk_size, meta_ciphertext, owner_key_ciphertext,
expires_at, max_downloads, downloads, created_at)`, `nonces (nonce, expires_at)`,
`reports (drop_id, reason, created_at)`.

Pages: `/` (the pitch and the drop zone), `/d/[id]` (download), `/drops` (the owner's drops).

## Security notes

- The server never sees file keys or plaintext. Its database holds only ciphertext, sizes and times.
- The honest limit of any web app that encrypts in the browser: whoever serves the page's code could
  change it. Mitigations: a strict Content-Security-Policy, no third-party scripts on the drop and
  download pages, and saying this plainly in the FAQ.
- A lost link means a lost file, by design.

## Open risks, in the order to settle them

1. **Pre-signed URLs on Hippius.** If Hippius's S3 can't sign browser uploads and downloads (or send
   CORS headers), ciphertext has to pass through a small upload service of our own, because Vercel
   functions accept at most 4.5 MB per request. This is the first thing to test, before any app code.
2. **One storage provider.** Hippius is the only live storage subnet. That's acceptable for drops that
   live days; an encrypted backup copy elsewhere can come later.
3. **Abuse and law.** Encrypted, anonymous sharing attracts bad uploads. Terms, reporting and limits
   ship in v1.

## Theme direction (to confirm with 21st.dev references)

"Sealed matter": a dark void where a dropped file breaks into glowing hex bytes that stream into a
τ-shaped box and lock. That upload moment is the signature. Acid-lime and violet on near-black, a
chrome display face, oversized type. It respects reduced motion with a static version.
Components to source from 21st.dev: an animated hero, a drag-and-drop upload zone, a glowing card for
the share link, and a table for the owner's drops.

## Not in v1

Payments, passwords on drops, folders, teams, a mobile app, storage outside Hippius.

## Build order

1. Test Hippius: pre-signed upload and download, and CORS (about an hour).
2. App skeleton, wallet sign-in and the database.
3. Encrypt and upload.
4. Download and decrypt.
5. The owner's drops, expiry cron and reporting.
6. Theme and polish, with the 21st.dev components.
