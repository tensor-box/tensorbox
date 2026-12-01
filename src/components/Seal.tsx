"use client";

import { useEffect, useRef } from "react";

/**
 * idle: no file yet. ready: a file waits (reversed: the sealed envelope waits). moving: bytes in flight,
 * following `progress`. done: the envelope is sealed (reversed: the file is whole again).
 */
export type SealState = "idle" | "ready" | "moving" | "done";

type Props = {
  state: SealState;
  progress: number;
  reverse?: boolean;
  className?: string;
  onLock?: (x: number, y: number) => void;
};
type Point = { x: number; y: number };
/** st: 0 at rest in the file, 1 flying, 2 landed (in the envelope, or back in the file when reversed). */
type Cell = { c: number; r: number; text: string; t: number; st: 0 | 1 | 2 };
/** A byte in flight: from its cell, or (idle) from a loose point. */
type Bit = { bend: number; born: number; dur: number; text: string } & ({ cell: Cell } | { cell: null; from: Point });

const HEX = "0123456789ABCDEF";
const byte = () => HEX[(Math.random() * 16) | 0] + HEX[(Math.random() * 16) | 0];
const COLS = 6;
const ROWS = 7;
/** Loose bytes in the reduced-motion picture, as fractions of the canvas. */
const STILL_BYTES = [
  [0.1, 0.16],
  [0.2, 0.6],
  [0.3, 0.28],
  [0.78, 0.18],
  [0.87, 0.52],
  [0.7, 0.66],
  [0.12, 0.4],
];

/** A quadratic arc from `a` to `b` that bulges upward; `e` in 0..1. */
function curve(a: Point, b: Point, bend: number, S: number, e: number): Point {
  const cx = (a.x + b.x) / 2 + (bend - 0.5) * S * 0.8;
  const cy = Math.min(a.y, b.y) - S * (0.1 + 0.3 * bend);
  const k = 1 - e;
  return { x: k * k * a.x + 2 * k * e * cx + e * e * b.x, y: k * k * a.y + 2 * k * e * cy + e * e * b.y };
}

/**
 * The signature moment: a file dissolves into hex bytes that stream into an envelope; the flap folds shut, a wax
 * seal stamps it with the cube mark and a postmark lands. `reverse` plays it for downloads: the seal lifts, the flap opens
 * and the bytes rebuild the file. Decorative only; callers show progress in text. Still under reduced motion;
 * paused offscreen and in hidden tabs. `onLock` gets the seal's centre on screen when it stamps.
 */
export function Seal({ state, progress, reverse = false, className, onLock }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const input = useRef({ state, progress, reverse });
  const locked = useRef(onLock);
  const repaint = useRef(() => {});

  useEffect(() => {
    input.current = { state, progress, reverse };
    repaint.current();
  }, [state, progress, reverse]);

  useEffect(() => {
    locked.current = onLock;
  }, [onLock]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const css = getComputedStyle(canvas);
    const token = (name: string) => css.getPropertyValue(name).trim();
    const color = {
      ink: token("--color-ink"),
      ink3: token("--color-ink-3"),
      paper: token("--color-paper"),
      paper2: token("--color-paper-2"),
      paper3: token("--color-paper-3"),
      wax: token("--color-wax"),
      post: token("--color-post"),
    };
    const mono = token("--font-mono") || "monospace";
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const rows = Array.from({ length: 24 }, () => Array.from({ length: 16 }, byte).join(" "));
    // A download page opens on the sealed envelope, not on one sealing itself.
    const startShut = input.current.reverse && input.current.state === "ready";

    let W = 0;
    let H = 0;
    let raf = 0;
    let last = 0;
    let onScreen = true;
    let seen = "";
    let envU = -1;
    let lid = startShut ? 0 : 1; // the flap: 1 open, 0 shut
    let fill = startShut ? 1 : 0;
    let fileA = startShut ? 0.45 : 0;
    let waxA = startShut ? 1 : 0; // the seal's presence
    let stamp = startShut ? 1 : 0; // 0..1 while the seal lands; drives its drop and squash
    let markA = startShut ? 1 : 0; // the postmark
    let flash = 0;
    let flashed = false;
    let nextAmbient = 0;
    let nextFlicker = 0;
    let cells: Cell[] = [];
    let bits: Bit[] = [];

    const resetCells = (reversed: boolean) => {
      cells = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const near = reversed ? 1 - c / (COLS - 1) : c / (COLS - 1); // columns nearest the envelope move first
          cells.push({ c, r, text: byte(), t: 0.02 + 0.5 * (1 - near) + 0.46 * Math.random(), st: 0 });
        }
      }
      cells.sort((a, b) => a.t - b.t);
      bits = bits.filter((b) => !b.cell);
    };

    const fit = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width;
      H = rect.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const frame = (now: number, dt: number, still: boolean) => {
      const { state, progress, reverse } = input.current;
      if (state !== seen) {
        if (state === "idle" || state === "ready" || (state === "moving" && seen === "done")) {
          resetCells(reverse);
          flashed = false;
        }
        seen = state;
      }
      const goal = state === "done" ? 1 : state === "moving" ? progress : 0;
      const ease = (ms: number) => (still ? 1 : 1 - Math.exp(-dt / ms));

      // Layout: the file on the side the bytes come from, the envelope (w by h) on the other.
      const S = Math.min(H * 0.46, W * 0.3);
      const target = reverse ? 0.3 : state === "idle" ? 0.5 : 0.68;
      envU = envU < 0 ? target : envU + (target - envU) * ease(260);
      const ex = W * envU;
      const w = S * 1.3;
      const h = S * 0.84;
      const x0 = ex - w / 2;
      const y0 = H * 0.56 - h / 2;
      const fw = S * 0.8;
      const fh = S;
      const fl = W * (reverse ? 0.74 : 0.26) - fw / 2;
      const ft = H * 0.52 - fh / 2;
      const at = (cell: Cell) => ({
        x: fl + fw * (0.14 + (0.72 * (cell.c + 0.5)) / COLS),
        y: ft + fh * (0.27 + (0.64 * (cell.r + 0.5)) / ROWS),
      });
      const fs = Math.max(7, ((fw * 0.72) / COLS) * 0.52);
      const waxAt = { x: ex, y: y0 + h * 0.62 }; // where the shut flap's tip lands, and the wax goes
      const R = S * 0.14;

      // Move bytes.
      if (still) {
        bits = [];
        for (const cell of cells) cell.st = cell.t < goal ? 2 : 0;
      } else {
        let budget = 3; // at most 3 new bytes a frame, so even a tiny file visibly dissolves
        for (const cell of cells) {
          if (cell.t >= goal || budget === 0) break;
          if (cell.st !== 0) continue;
          cell.st = 1;
          budget--;
          bits.push({ cell, bend: Math.random(), born: now, dur: 650 + Math.random() * 550, text: cell.text });
        }
        if (!reverse && state === "idle" && now > nextAmbient) {
          nextAmbient = now + 260 + Math.random() * 420;
          const side = Math.random() < 0.5 ? -1 : 1;
          const from = { x: W * (0.5 + side * (0.24 + Math.random() * 0.24)), y: H * (0.06 + Math.random() * 0.5) };
          bits.push({ cell: null, from, bend: Math.random(), born: now, dur: 2400 + Math.random() * 1800, text: byte() });
        }
        if (state === "ready" && now > nextFlicker) {
          nextFlicker = now + 140;
          cells[(Math.random() * cells.length) | 0].text = byte();
        }
        bits = bits.filter((b) => {
          if (now - b.born < b.dur) return true;
          if (b.cell) b.cell.st = 2;
          return false;
        });
      }

      const landed = cells.filter((c) => c.st === 2).length / cells.length;
      const launched = cells.filter((c) => c.st !== 0).length / cells.length;
      const shut = reverse ? state === "ready" : state === "done" && !bits.some((b) => b.cell);
      lid += ((shut ? 0 : 1) - lid) * ease(240);
      fill += ((reverse ? 1 - launched : landed) - fill) * ease(200);
      const fileTarget = reverse ? (state === "ready" ? 0.45 : 1) : state === "idle" ? 0 : state === "done" ? 0.3 : 1;
      fileA += (fileTarget - fileA) * ease(300);

      // The wax: stamped once the flap is shut, lifted the moment a download starts.
      const sealed = shut && lid < 0.04;
      if (!reverse && sealed && !flashed) {
        flashed = true;
        stamp = still ? 1 : 0;
        flash = still ? 0 : 1;
        if (!still) {
          const rect = canvas.getBoundingClientRect();
          locked.current?.(rect.left + waxAt.x, rect.top + waxAt.y);
        }
      }
      if (reverse) stamp = 1;
      else if (flashed) stamp = Math.min(1, stamp + (still ? 1 : dt / 420));
      waxA += ((sealed ? 1 : 0) - waxA) * ease(reverse ? 220 : 50);
      markA += ((sealed && stamp >= 1 ? 1 : 0) - markA) * ease(300);
      flash = still ? 0 : Math.max(0, flash - dt / 900);

      ctx.clearRect(0, 0, W, H);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const text = (s: string, p: Point, size: number, tint: string, alpha: number) => {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = tint;
        ctx.font = `500 ${size}px ${mono}`;
        ctx.fillText(s, p.x, p.y);
      };
      const stroke = (width: number, tint = color.ink, alpha = 1) => {
        ctx.globalAlpha = alpha;
        ctx.lineWidth = width;
        ctx.strokeStyle = tint;
        ctx.stroke();
      };
      const lw = Math.max(1.5, S * 0.012);

      // The file: a sheet with a folded corner, full of its bytes.
      if (fileA > 0.01) {
        const ear = fw * 0.24;
        ctx.beginPath();
        ctx.moveTo(fl, ft);
        ctx.lineTo(fl + fw - ear, ft);
        ctx.lineTo(fl + fw, ft + ear);
        ctx.lineTo(fl + fw, ft + fh);
        ctx.lineTo(fl, ft + fh);
        ctx.closePath();
        ctx.globalAlpha = fileA;
        ctx.fillStyle = color.paper2;
        ctx.fill();
        stroke(lw, color.ink3, fileA);
        ctx.beginPath();
        ctx.moveTo(fl + fw - ear, ft);
        ctx.lineTo(fl + fw - ear, ft + ear);
        ctx.lineTo(fl + fw, ft + ear);
        stroke(lw, color.ink3, fileA);
        for (const cell of cells) if (cell.st === (reverse ? 2 : 0)) text(cell.text, at(cell), fs, color.ink3, fileA);
      }

      // The flap: open above the envelope (drawn behind it), or folding down over it (drawn last).
      const tip = y0 - h * 0.62 * (2 * lid - 1);
      const flap = () => {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(ex, tip);
        ctx.lineTo(x0 + w, y0);
        ctx.closePath();
        ctx.globalAlpha = 1;
        ctx.fillStyle = color.paper3;
        ctx.fill();
        stroke(lw);
      };
      if (lid > 0.5) flap();

      // The envelope's back, filling with bytes as they arrive.
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x0, y0, w, h, S * 0.03);
      ctx.globalAlpha = 1;
      ctx.fillStyle = color.paper2;
      ctx.fill();
      ctx.clip();
      if (fill > 0.003) {
        const top = y0 + h * (1 - fill);
        const lh = h / 9;
        ctx.fillStyle = color.post;
        ctx.globalAlpha = 0.08;
        ctx.fillRect(x0, top, w, h);
        ctx.globalAlpha = 0.45;
        ctx.font = `${lh * 0.55}px ${mono}`;
        ctx.textAlign = "left";
        for (let i = 0; y0 + h - (i + 0.5) * lh > top + lh * 0.3; i++) {
          ctx.fillText(rows[i % rows.length], x0 + lh * 0.4, y0 + h - (i + 0.5) * lh);
        }
        ctx.globalAlpha = 0.9;
        ctx.fillRect(x0, top, w, 1.5);
      }
      ctx.restore();
      ctx.beginPath();
      ctx.roundRect(x0, y0, w, h, S * 0.03);
      stroke(lw);

      // The front: two side folds and the bottom pocket.
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(ex - w * 0.08, y0 + h * 0.56);
      ctx.moveTo(x0 + w, y0);
      ctx.lineTo(ex + w * 0.08, y0 + h * 0.56);
      stroke(lw * 0.8, color.ink, 0.3);
      ctx.beginPath();
      ctx.moveTo(x0, y0 + h);
      ctx.lineTo(ex, y0 + h * 0.44);
      ctx.lineTo(x0 + w, y0 + h);
      ctx.closePath();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = color.paper2;
      ctx.fill();
      stroke(lw);

      // Bytes in flight: airmail blue while moving, wax red at the envelope's mouth. Each drops in (or climbs out)
      // at its own spot along the opening, so they don't pile up on one point.
      for (const b of bits) {
        const t = Math.min(1, (now - b.born) / b.dur);
        const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        const fade = Math.max(0, Math.min(1, t / 0.12, (1 - t) / 0.12));
        const slot = { x: ex + (b.bend - 0.5) * w * 0.5, y: y0 + h * 0.06 };
        if (!b.cell) {
          text(b.text, curve(b.from, slot, b.bend, S, e), 12 * (1 - 0.35 * e), color.post, fade * 0.55);
          continue;
        }
        const p = reverse ? curve(slot, at(b.cell), b.bend, S, e) : curve(at(b.cell), slot, b.bend, S, e);
        const near = reverse ? t < 0.2 : t > 0.8;
        text(b.text, p, fs * (1 + 0.35 * Math.sin(Math.PI * t)), near ? color.wax : color.post, fade);
      }
      if (still && state === "idle") {
        STILL_BYTES.forEach(([u, v], i) => text(rows[i].slice(0, 2), { x: W * u, y: H * v }, 12, color.post, 0.45));
      }
      if (still && state === "moving") {
        const mouth = { x: ex, y: y0 };
        const a = reverse ? mouth : { x: fl + fw, y: ft + fh / 2 };
        const z = reverse ? { x: fl, y: ft + fh / 2 } : mouth;
        for (let i = 1; i < 6; i++) text(rows[i].slice(0, 2), curve(a, z, 0.5, S, i / 6), fs * 1.2, color.post, 0.9);
      }

      if (lid <= 0.5) flap();

      // The wax seal, pressed with the cube mark: it lands big and squashes flat, or lifts away when reversed.
      if (waxA > 0.01) {
        const k = stamp;
        const drop = 1 + 0.6 * (1 - k) ** 2;
        const squash = Math.sin(Math.PI * k);
        const a = waxA * (reverse ? 1 : Math.min(1, k * 3));
        ctx.save();
        ctx.translate(waxAt.x, waxAt.y - (reverse ? (1 - waxA) * S * 0.25 : 0));
        ctx.scale(drop * (1 + 0.08 * squash), drop * (1 - 0.12 * squash));
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.fillStyle = color.wax;
        ctx.fill();
        ctx.setLineDash([R * 0.2, R * 0.16]);
        ctx.lineWidth = R * 0.28;
        ctx.strokeStyle = color.wax;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.72, 0, Math.PI * 2);
        ctx.globalAlpha = a * 0.4;
        ctx.lineWidth = Math.max(1, R * 0.05);
        ctx.strokeStyle = color.paper;
        ctx.stroke();
        // The mark: a line cube, as in the logo.
        const hx = R * 0.435;
        const hy = R * 0.25;
        ctx.beginPath();
        ctx.moveTo(0, -R * 0.5);
        ctx.lineTo(hx, -hy);
        ctx.lineTo(hx, hy);
        ctx.lineTo(0, R * 0.5);
        ctx.lineTo(-hx, hy);
        ctx.lineTo(-hx, -hy);
        ctx.closePath();
        ctx.moveTo(0, 0);
        ctx.lineTo(hx, -hy);
        ctx.moveTo(0, 0);
        ctx.lineTo(0, R * 0.5);
        ctx.moveTo(0, 0);
        ctx.lineTo(-hx, -hy);
        ctx.globalAlpha = a;
        ctx.lineWidth = R * 0.12;
        ctx.stroke();
        ctx.restore();
      }

      // The postmark: two rings and wavy cancel lines in airmail blue, top right of the envelope.
      if (markA > 0.01) {
        const r = h * 0.17;
        const cx = x0 + w - r * 1.5;
        const cy = y0 + r * 1.45;
        ctx.lineWidth = Math.max(1, S * 0.008);
        ctx.strokeStyle = color.post;
        ctx.globalAlpha = markA * 0.65;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = markA * 0.4;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.76, 0, Math.PI * 2);
        for (let i = -1; i <= 1; i++) {
          const y = cy + i * r * 0.42;
          ctx.moveTo(cx - r * 3.4, y);
          for (let x = cx - r * 3.4, up = true; x < cx - r * 1.25; x += r * 0.25, up = !up) {
            ctx.quadraticCurveTo(x + r * 0.125, y + (up ? -1 : 1) * r * 0.2, x + r * 0.25, y);
          }
        }
        ctx.stroke();
      }

      // The seal's flash: one wax ring leaving it.
      if (flash > 0) {
        const g = R * (1.2 + 3 * (1 - flash));
        ctx.globalAlpha = flash * 0.7;
        ctx.lineWidth = 2;
        ctx.strokeStyle = color.wax;
        ctx.beginPath();
        ctx.arc(waxAt.x, waxAt.y, g, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      raf = 0;
      frame(now, Math.min(64, now - last), false);
      last = now;
      schedule();
    };
    const schedule = () => {
      if (!raf && onScreen && !document.hidden && !motion.matches) raf = requestAnimationFrame(tick);
    };
    // Where it can't animate (reduced motion, a hidden tab, offscreen), draw the still picture rather than nothing.
    const paint = () => (motion.matches || document.hidden || !onScreen ? frame(performance.now(), 0, true) : schedule());
    const onMotion = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      paint();
    };

    resetCells(input.current.reverse);
    fit();
    paint();
    repaint.current = paint;
    const resized = new ResizeObserver(() => {
      fit(); // resizing clears the canvas, so paint again whether or not the loop is running
      paint();
    });
    resized.observe(canvas);
    const visible = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      schedule();
    });
    visible.observe(canvas);
    document.addEventListener("visibilitychange", schedule);
    motion.addEventListener("change", onMotion);
    return () => {
      cancelAnimationFrame(raf);
      resized.disconnect();
      visible.disconnect();
      document.removeEventListener("visibilitychange", schedule);
      motion.removeEventListener("change", onMotion);
      repaint.current = () => {};
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
}
