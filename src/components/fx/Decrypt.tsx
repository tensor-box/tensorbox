"use client";

import { useLayoutEffect, useRef } from "react";
import { frame, type Mode } from "./cipher";

const DURATION = 800;
const STEP = 45; // new glyphs about 22 times a second, not every frame

/**
 * Text that decrypts on screen. resolve: glyphs turn into the text, for text shown the moment it's
 * decrypted. dissolve: the text turns into glyphs, for something being deleted. Screen readers get the real
 * text only. Final text at once under reduced motion.
 */
export function Decrypt({ text, mode = "resolve" }: { text: string; mode?: Mode }) {
  const shown = useRef<HTMLSpanElement>(null);

  // A layout effect, so a `resolve` never paints its plain text first.
  useLayoutEffect(() => {
    const el = shown.current;
    if (!el) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = text;
      return;
    }
    const chars = Array.from(text);
    const start = performance.now();
    let raf = 0;
    let last = -1;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION);
      const step = Math.floor((now - start) / STEP);
      if (step !== last || t === 1) {
        last = step;
        el.textContent = frame(chars, mode, t, Math.random);
      }
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    tick(start);
    return () => cancelAnimationFrame(raf);
  }, [text, mode]);

  return (
    <span>
      <span className="sr-only select-none">{text}</span>
      <span ref={shown} aria-hidden>
        {text}
      </span>
    </span>
  );
}
