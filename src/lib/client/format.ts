const UNITS = ["B", "KB", "MB", "GB"];

/** 1024-based, like LIMITS: 1536 is "1.5 KB", 2 GiB is "2 GB". */
export function bytes(n: number): string {
  let i = 0;
  while (n >= 1024 && i < UNITS.length - 1) {
    n /= 1024;
    i++;
  }
  return `${i === 0 || n >= 10 ? Math.round(n) : Math.round(n * 10) / 10} ${UNITS[i]}`;
}

/** "Oct 7, 2:05 PM" in the reader's own locale and time zone. */
export function when(ms: number): string {
  return new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function short(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}
