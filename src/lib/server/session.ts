/**
 * Wallet sign-in: single-use nonces, Sign-In with Ethereum on Elysium, and the session cookie.
 * Pure on purpose (node:crypto and viem only), so `node scripts/server-check.ts` runs it as is.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createPublicClient, http, zeroAddress } from "viem";
// @ts-expect-error -- Node type stripping in the standalone server check needs .ts
import { elysium } from "../elysium.ts";
import { parseSiweMessage, validateSiweMessage, verifySiweMessage } from "viem/siwe";
import type { Db } from "./db";

export type Address = `0x${string}`;

const NONCE_TTL_MS = 10 * 60_000;
const SESSION_TTL_S = 7 * 86_400;
const production = process.env.NODE_ENV === "production";
/** __Host- in production: the browser keeps it only if Secure, host-only and on path /, so no subdomain can plant one. */
export const SESSION_COOKIE = production ? "__Host-taobox_session" : "taobox_session";

// Elysium mainnet, so smart-contract wallets verify too (ERC-1271, or ERC-6492 before they're deployed).
const client = createPublicClient({ chain: elysium, transport: http() });

/** A new sign-in nonce, good once within 10 minutes. */
export async function newNonce(d: Db, now = Date.now()): Promise<string> {
  const nonce = randomBytes(16).toString("hex"); // not viem's generateSiweNonce, which draws from Math.random
  await d.query("DELETE FROM nonces WHERE expires_at <= $1", [now]);
  await d.query("INSERT INTO nonces (nonce, expires_at) VALUES ($1, $2)", [nonce, now + NONCE_TTL_MS]);
  return nonce;
}

/** True exactly once for an issued nonce that hasn't expired. */
export async function burnNonce(d: Db, nonce: string, now = Date.now()): Promise<boolean> {
  return (await d.query("DELETE FROM nonces WHERE nonce = $1 AND expires_at > $2 RETURNING 1", [nonce, now])).length === 1;
}

/** Explicit origins for the site. Vercel's production alias is also safe to accept. */
export function siteOrigins(req: Request): string[] {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return [
    ...(site ? [new URL(site).origin] : []),
    ...(vercelHost ? [new URL(`https://${vercelHost}`).origin] : []),
    ...(!production ? [new URL(req.url).origin] : []),
  ];
}

/**
 * Checks a signed Sign-In with Ethereum message (this site, Elysium, fresh), burns its nonce and verifies the
 * signature on chain. The wallet (lowercase), or an error safe to show.
 */
export async function signIn(d: Db, req: Request, message: string, signature: Address, now = Date.now()): Promise<{ address: Address } | { error: string }> {
  const m = parseSiweMessage(message);
  if (!m.domain || !m.uri || !siteOrigins(req).some(origin => m.uri === origin && m.domain === new URL(origin).host)) {
    return { error: "This sign-in request is for a different site." };
  }
  if (m.chainId !== elysium.id) return { error: "Sign in on Elysium Mainnet (chain 99901)." };
  // On-chain checks pass for the zero address with any 65-byte signature (ecrecover of junk is 0).
  if (!m.address || !m.nonce || m.address.toLowerCase() === zeroAddress) return { error: "This sign-in request is incomplete." };
  // The nonce lives 10 minutes, so issuedAt must fall within 10 minutes of now (either way, for clock skew).
  if (!(Math.abs(now - (m.issuedAt?.getTime() ?? NaN)) <= NONCE_TTL_MS) || !validateSiweMessage({ message: m, time: new Date(now) }))
    return { error: "This sign-in request has expired. Check your device's clock and try again." };
  if (!(await burnNonce(d, m.nonce, now))) return { error: "This sign-in request was already used or has expired. Try again." };
  const ok = await verifySiweMessage(client, { message, signature, time: new Date(now) }).catch((e: unknown) => {
    console.error("[auth] Signature check failed:", (e as { shortMessage?: string }).shortMessage ?? String(e));
    return false;
  });
  return ok ? { address: m.address.toLowerCase() as Address } : { error: "That signature doesn't match the wallet. Try again." };
}

function secret(): string {
  const s = process.env.SESSION_SECRET ?? "";
  if (Buffer.byteLength(s) < 32) throw new Error("Set SESSION_SECRET to at least 32 bytes: openssl rand -hex 32");
  return s;
}
const mac = (body: string) => createHmac("sha256", secret()).update(body).digest("base64url");
const cookie = (value: string, maxAge: number) =>
  `${SESSION_COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${production ? "; Secure" : ""}`;

/**
 * Set-Cookie for a 7-day session. The value is `address.expiry.hmac`: expiry in unix seconds, HMAC-SHA256
 * of `address.expiry` keyed with SESSION_SECRET.
 * ponytail: stateless, so signing out can't revoke a copied cookie before it expires; rotating
 * SESSION_SECRET signs everyone out. Add a sessions table if per-session revocation matters.
 */
export function sessionCookie(address: Address, now = Date.now()): string {
  const body = `${address}.${Math.floor(now / 1000) + SESSION_TTL_S}`;
  return cookie(`${body}.${mac(body)}`, SESSION_TTL_S);
}

/** Set-Cookie that ends the session in this browser (a __Host- cookie is replaced only by one that's also Secure on /). */
export const endSession = () => cookie("", 0);

/** The wallet in this request's session cookie when it's genuine and unexpired, else null. */
export function sessionAddress(req: Request, now = Date.now()): Address | null {
  const value = req.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  const m = /^(0x[0-9a-f]{40})\.(\d{10})\.([\w-]{43})$/.exec(value ?? "");
  if (!m || Number(m[2]) * 1000 <= now) return null;
  const want = Buffer.from(mac(`${m[1]}.${m[2]}`));
  const got = Buffer.from(m[3]);
  return want.length === got.length && timingSafeEqual(want, got) ? (m[1] as Address) : null;
}

/** Wallets in ADMIN_ADDRESSES may delete any drop (a reported one) without reading it. */
export const isAdmin = (address: string) =>
  (process.env.ADMIN_ADDRESSES ?? "").toLowerCase().split(",").some((a) => a.trim() === address);
