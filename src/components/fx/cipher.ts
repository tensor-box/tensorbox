/** Cipher-glyph text for <Decrypt>. Pure, so scripts/fx-check.ts can test it without a browser. */

export type Mode = "resolve" | "dissolve";

const SETS = ["ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz", "0123456789"];

/** A random glyph of the same kind as `ch` (capital, small letter or digit); anything else stays as it is. */
export function glyph(ch: string, rand: () => number): string {
  const set = SETS.find((s) => s.includes(ch));
  return set ? set[Math.floor(rand() * set.length)] : ch;
}

/**
 * What `chars` (from `Array.from(text)`) shows at `t`, from 0 to 1. resolve: glyphs, then the real text from
 * the left. dissolve: the real text, turning into glyphs from the right.
 */
export function frame(chars: string[], mode: Mode, t: number, rand: () => number): string {
  const n = chars.length;
  return chars
    .map((ch, i) => {
      const hidden = mode === "resolve" ? t < (i + 1) / n : t >= (n - i) / n;
      return hidden ? glyph(ch, rand) : ch;
    })
    .join("");
}
