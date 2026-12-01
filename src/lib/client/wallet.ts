import "viem/window";
import { useSyncExternalStore } from "react";
import { getAddress, isAddress, numberToHex, toHex, type Address, type EIP1193Provider } from "viem";
import { elysium } from "@/lib/elysium";
import { createSiweMessage } from "viem/siwe";
import type { Me } from "@/lib/api";
import { VAULT_MESSAGE, vaultKeyFrom } from "@/lib/crypto";
import { short } from "./format";
import { api } from "./http";

/**
 * Wallet sign-in (injected provider only) and the vault key. The session is an HttpOnly cookie; the vault
 * key lives in this module's memory only and is never sent anywhere.
 */
type WalletState = { ready: boolean; address: Address | null; vault: boolean };

const NOT_CHECKED: WalletState = { ready: false, address: null, vault: false };
let state = NOT_CHECKED;
let vaultKey: CryptoKey | null = null;
let checked = false;
const listeners = new Set<() => void>();

function set(next: Partial<WalletState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!checked) {
    checked = true;
    api<Me>("/api/auth/me").then(
      (me) => set({ ready: true, address: me.address }),
      () => set({ ready: true }),
    );
  }
  return () => listeners.delete(listener);
}

/** `ready` turns true once we know whether this browser has a session. */
export function useWallet(): WalletState {
  return useSyncExternalStore(subscribe, () => state, () => NOT_CHECKED);
}

export const getVault = () => vaultKey;

async function injectedWallet(): Promise<EIP1193Provider> {
  if (window.ethereum) return window.ethereum;
  const injected = await new Promise<EIP1193Provider | undefined>((resolve) => {
    const finish = (provider?: EIP1193Provider) => {
      clearTimeout(timeout);
      window.removeEventListener("eip6963:announceProvider", announce);
      resolve(provider);
    };
    const announce = (event: Event) => {
      const provider = (event as CustomEvent<{ provider?: EIP1193Provider }>).detail?.provider;
      if (typeof provider?.request === "function") finish(provider);
    };
    const timeout = setTimeout(() => finish(window.ethereum), 300);
    window.addEventListener("eip6963:announceProvider", announce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
  });
  if (!injected) throw new Error("No wallet found. Open this site in a browser with an EVM wallet such as MetaMask or Rabby.");
  return injected;
}

async function connect(): Promise<{ provider: EIP1193Provider; address: Address }> {
  const provider = await injectedWallet();
  const [address] = await provider.request({ method: "eth_requestAccounts" });
  if (!address || !isAddress(address, { strict: false })) throw new Error("Your wallet didn't share an account.");
  return { provider, address: getAddress(address.toLowerCase()) };
}

async function switchToElysium(provider: EIP1193Provider) {
  const chainId = numberToHex(elysium.id);
  const onElysium = async () => Number(await provider.request({ method: "eth_chainId" })) === elysium.id;
  if (await onElysium()) return;
  const switchChain = () => provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
  try {
    await switchChain();
  } catch (error) {
    const walletError = error as { code?: number; data?: { originalError?: { code?: number } } };
    if (walletError.code !== 4902 && walletError.data?.originalError?.code !== 4902) throw error;
    await provider.request({ method: "wallet_addEthereumChain", params: [{
      chainId, chainName: elysium.name, nativeCurrency: elysium.nativeCurrency,
      rpcUrls: [...elysium.rpcUrls.default.http], blockExplorerUrls: [elysium.blockExplorers.default.url],
    }] });
    if (!await onElysium()) await switchChain();
  }
  if (!await onElysium()) throw new Error("Switch your wallet to Elysium Mainnet and try again.");
}

function sign(provider: EIP1193Provider, address: Address, text: string) {
  return provider.request({ method: "personal_sign", params: [toHex(text), address] });
}

export async function signIn() {
  const { provider, address } = await connect();
  await switchToElysium(provider);
  const { nonce } = await api<{ nonce: string }>("/api/auth/nonce");
  const message = createSiweMessage({
    address,
    chainId: elysium.id,
    domain: window.location.host,
    uri: window.location.origin,
    version: "1",
    nonce,
    issuedAt: new Date(),
    statement: "Sign in to tensorBox. Signing is free and moves no funds.",
  });
  const me = await api<Me>("/api/auth/verify", "POST", { message, signature: await sign(provider, address, message) });
  vaultKey = null;
  set({ ready: true, address: me.address, vault: false });
}

export async function signOut() {
  await api("/api/auth/logout", "POST");
  vaultKey = null;
  set({ address: null, vault: false });
}

/** Signs VAULT_MESSAGE and keeps the derived key in memory, so drops can be listed with names and links. */
export async function unlockVault(): Promise<CryptoKey> {
  const signedIn = state.address;
  if (!signedIn) throw new Error("Sign in first.");
  const { provider, address } = await connect();
  if (address.toLowerCase() !== signedIn.toLowerCase()) {
    throw new Error(`Your wallet is on another account. Switch it to ${short(signedIn)}, then try again.`);
  }
  vaultKey = await vaultKeyFrom(await sign(provider, address, VAULT_MESSAGE));
  set({ vault: true });
  return vaultKey;
}
