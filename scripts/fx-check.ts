/**
 * Self-check for the glyph logic behind <Decrypt>. Run: node scripts/fx-check.ts
 */
import assert from "node:assert/strict";
// @ts-expect-error -- Node's type stripping needs the .ts extension; the shared tsconfig doesn't allow it
import { frame, glyph } from "../src/components/fx/cipher.ts";

const first = () => 0; // always the first glyph of a set: "A", "a" or "0"
const text = "Send 2 files, now.";
const chars = Array.from(text);

// Glyphs keep their kind, so lines barely reflow.
assert.equal(glyph("Q", first), "A");
assert.equal(glyph("q", first), "a");
assert.equal(glyph("7", first), "0");
for (const ch of [" ", ".", ",", "#", "é", "😀"]) assert.equal(glyph(ch, first), ch);

// resolve: all glyphs at 0, the real text at 1.
assert.equal(frame(chars, "resolve", 0, first), "Aaaa 0 aaaaa, aaa.");
assert.equal(frame(chars, "resolve", 1, first), text);
assert.equal(frame(chars, "resolve", 0.5, first), "Send 2 fiaaa, aaa."); // the left half resolves first
// dissolve: the real text at 0, all glyphs at 1, and the right end goes first.
assert.equal(frame(chars, "dissolve", 0, first), text);
assert.equal(frame(chars, "dissolve", 0.3, first), "Send 2 files, aaa.");
assert.equal(frame(chars, "dissolve", 1, first), "Aaaa 0 aaaaa, aaa.");
// Accents and emoji survive (Array.from splits by code point).
assert.equal(frame(Array.from("é😀x"), "resolve", 0, first), "é😀a");

console.log("fx-check: ok");
