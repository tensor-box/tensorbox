"use client";

import { useEffect, useRef } from "react";

type Ripple = { x: number; y: number; born: number; tint: string; alpha: number; speed: number; life: number };

const STEP = 16; // spacing of the points along each line, px
const REACH = 260; // how far the pointer's pull reaches, px
const WARP = 24; // the most a point moves toward the pointer, px

/** Every mounted field, so `ripple` can reach them. */
const fields = new Set<(x: number, y: number) => void>();

/** A wax ripple from a point on screen (client px) through every field: the envelope being sealed. */
export function ripple(x: number, y: number) {
  fields.forEach((send) => send(x, y));
}

/**
 * Ruled letter-paper lines that bend toward a mouse or pen and ripple where you click or tap. Adapted from
 * satoriui's Kinetic Grid on 21st.dev. Fills its `relative` parent and draws frames only while something moves:
 * paused offscreen and in hidden tabs, still under reduced motion. Touch moves don't bend it, so scrolling stays
 * calm.
 */
export function KineticField({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const css = getComputedStyle(canvas);
    const token = (name: string) => css.getPropertyValue(name).trim();
    const post = token("--color-post");
    const wax = token("--color-wax");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");

    let W = 0;
    let H = 0;
    let raf = 0;
    let last = 0;
    let onScreen = true;
    let here = false; // the pointer is over the field
    let presence = 0; // eases toward 1 while it's here, toward 0 once it leaves
    const pointer = { x: 0, y: 0 }; // eases toward `target`
    const target = { x: 0, y: 0 };
    let ripples: Ripple[] = [];

    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, W, H);
      const gap = W < 640 ? 32 : 40; // ruling, like letter paper
      const cols = Math.max(2, Math.ceil(W / STEP)) + 1;
      const cw = W / (cols - 1);
      const lines: { xs: number[]; ys: number[]; lit: number[] }[] = [];
      for (let gy = gap; gy < H; gy += gap) {
        const xs: number[] = [];
        const ys: number[] = [];
        const lit: number[] = []; // 0..1: how close each point is to the pointer
        for (let col = 0; col < cols; col++) {
          const gx = col * cw;
          // Line ends barely move, so the lines stay pinned to the section's sides.
          const pin = Math.min(col / 1.5, (cols - 1 - col) / 1.5, 1) ** 2;
          let x = gx;
          let y = gy;
          const dx = gx - pointer.x;
          const dy = gy - pointer.y;
          const d = Math.hypot(dx, dy);
          if (d > 0 && d < REACH) {
            const pull = (1 - d / REACH) ** 2 * Math.min(1, d / 60) * WARP * pin * presence;
            x -= (dx / d) * pull;
            y -= (dy / d) * pull;
          }
          for (const r of ripples) {
            const age = Math.max(0, now - r.born);
            const rx = gx - r.x;
            const ry = gy - r.y;
            const rd = Math.hypot(rx, ry) || 1;
            const off = rd - (age / 1000) * r.speed; // + ahead of the ring, - behind it
            if (Math.abs(off) < 55) {
              const push = (1 - Math.abs(off) / 55) * (1 - age / r.life) * 18 * pin * Math.sign(off);
              x -= (rx / rd) * push;
              y -= (ry / rd) * push;
            }
          }
          const p = Math.max(0, 1 - d / REACH) * pin * presence;
          xs.push(x);
          ys.push(y);
          lit.push(p * p * (3 - 2 * p));
        }
        lines.push({ xs, ys, lit });
      }

      // The ruled lines, then the stretch near the pointer drawn darker over them.
      ctx.globalAlpha = 0.12;
      ctx.lineWidth = 1;
      ctx.strokeStyle = post;
      ctx.beginPath();
      for (const l of lines) {
        ctx.moveTo(l.xs[0], l.ys[0]);
        for (let i = 1; i < l.xs.length; i++) ctx.lineTo(l.xs[i], l.ys[i]);
      }
      ctx.stroke();
      ctx.lineWidth = 1.5;
      for (const l of lines) {
        for (let i = 1; i < l.xs.length; i++) {
          const t = (l.lit[i - 1] + l.lit[i]) / 2;
          if (t < 0.01) continue;
          ctx.globalAlpha = 0.55 * t;
          ctx.beginPath();
          ctx.moveTo(l.xs[i - 1], l.ys[i - 1]);
          ctx.lineTo(l.xs[i], l.ys[i]);
          ctx.stroke();
        }
      }

      for (const r of ripples) {
        const age = Math.max(0, now - r.born);
        ctx.globalAlpha = r.alpha * (1 - age / r.life);
        ctx.strokeStyle = r.tint;
        ctx.beginPath();
        ctx.arc(r.x, r.y, (age / 1000) * r.speed, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    const busy = () =>
      ripples.length > 0 ||
      Math.abs(presence - (here ? 1 : 0)) > 0.01 ||
      Math.abs(target.x - pointer.x) + Math.abs(target.y - pointer.y) > 0.5;
    const tick = (now: number) => {
      raf = 0;
      // The same easing at any frame rate; the first frame after a rest takes one normal step.
      const k = 1 - Math.exp(-(last ? Math.min(64, now - last) : 16) / 200);
      last = now;
      pointer.x += (target.x - pointer.x) * k;
      pointer.y += (target.y - pointer.y) * k;
      presence += ((here ? 1 : 0) - presence) * k;
      ripples = ripples.filter((r) => now - r.born < r.life);
      draw(now);
      if (busy()) schedule();
      else last = 0;
    };
    const schedule = () => {
      if (!raf && onScreen && !document.hidden && !motion.matches) raf = requestAnimationFrame(tick);
    };

    const local = (clientX: number, clientY: number) => {
      const r = canvas.getBoundingClientRect();
      const x = clientX - r.left;
      const y = clientY - r.top;
      return { x, y, inside: x >= 0 && y >= 0 && x <= r.width && y <= r.height };
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !onScreen || motion.matches) return;
      const p = local(e.clientX, e.clientY);
      if (!p.inside && !here) return;
      if (p.inside && !here) {
        pointer.x = p.x; // appear at the pointer rather than sliding in from where it left
        pointer.y = p.y;
      }
      here = p.inside;
      target.x = p.x;
      target.y = p.y;
      schedule();
    };
    const add = (clientX: number, clientY: number, lock: boolean) => {
      if (motion.matches) return;
      const p = local(clientX, clientY);
      if (!lock && !p.inside) return;
      const born = performance.now();
      ripples.push(
        lock
          ? { x: p.x, y: p.y, born, tint: wax, alpha: 0.5, speed: 520, life: 1400 }
          : { x: p.x, y: p.y, born, tint: post, alpha: 0.25, speed: 400, life: 830 },
      );
      schedule();
    };
    const onUp = (e: PointerEvent) => {
      if (e.button === 0) add(e.clientX, e.clientY, false);
    };
    const send = (x: number, y: number) => add(x, y, true);
    const onOut = (e: PointerEvent) => {
      if (e.relatedTarget) return; // still inside the page
      here = false;
      schedule();
    };
    const repaint = () => {
      fit(); // resizing clears the canvas
      draw(performance.now());
    };
    const onMotion = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      ripples = [];
      presence = 0;
      here = false;
      draw(performance.now());
    };

    const resized = new ResizeObserver(repaint);
    resized.observe(canvas);
    const visible = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      schedule();
    });
    visible.observe(canvas);
    fields.add(send);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointerout", onOut, { passive: true });
    document.addEventListener("visibilitychange", schedule);
    motion.addEventListener("change", onMotion);
    return () => {
      cancelAnimationFrame(raf);
      fields.delete(send);
      resized.disconnect();
      visible.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointerout", onOut);
      document.removeEventListener("visibilitychange", schedule);
      motion.removeEventListener("change", onMotion);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 size-full [mask-image:linear-gradient(to_bottom,black_70%,transparent)] ${className}`}
    />
  );
}
