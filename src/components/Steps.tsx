"use client";

import { useInView } from "motion/react";
import { useRef, type CSSProperties } from "react";

const delay = (s: number) => ({ "--d": `${s}s` }) as CSSProperties;

const PIECES: [number, number, string][] = [
  [186, 34, "8 MB"],
  [250, 34, "8 MB"],
  [186, 98, "8 MB"],
  [250, 98, "3 MB"],
];

/** 1: the file is cut into 8 MB pieces, and each one gets a wax seal in turn. */
function Pieces() {
  return (
    <svg viewBox="0 0 320 180" className="h-[180px] w-[320px] max-w-full" fill="none" aria-hidden="true">
      <path
        d="M34 34h60l20 20v96H34z M94 34v20h20"
        className="fill-paper-2 stroke-ink"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M48 70h48 M48 84h52 M48 98h40 M48 112h50 M48 126h36" className="stroke-ink" strokeOpacity="0.3" strokeWidth="1.2" />
      <path d="M126 92H170" className="stroke-ink" strokeWidth="1.4" strokeDasharray="4 5" />
      <path d="M166 86l8 6-8 6" className="stroke-ink" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      {PIECES.map(([x, y, size], i) => (
        <g key={i} transform={`translate(${x},${y})`}>
          <rect
            width="52"
            height="48"
            rx="3"
            className="fill-paper-2 stroke-ink"
            strokeWidth="1.3"
            strokeOpacity={i === 3 ? 0.5 : 1}
            strokeDasharray={i === 3 ? "4 3" : undefined}
          />
          <text x="8" y="30" className="fill-ink-2 font-mono text-[11px]">
            {size}
          </text>
          <circle cx="44" cy="40" r="8" className="art-seal fill-wax" style={delay(i * 0.35)} />
        </g>
      ))}
    </svg>
  );
}

const ROUTES = [
  { d: "M104 88C160 88 170 30 244 30", x: 256, y: 30 },
  { d: "M104 90C170 90 180 72 256 72", x: 268, y: 72 },
  { d: "M104 92C170 92 180 110 256 110", x: 268, y: 110 },
  { d: "M104 94C160 94 170 152 244 152", x: 256, y: 152 },
];

/** 2: sealed pieces travel out along airmail routes, and each storage node lights up as one lands. */
function Storage() {
  return (
    <svg viewBox="0 0 320 180" className="h-[180px] w-[320px] max-w-full" fill="none" aria-hidden="true">
      <g transform="translate(26,64)">
        <rect x="8" y="-10" width="64" height="44" rx="3" className="fill-paper-2 stroke-ink" strokeOpacity="0.5" strokeWidth="1.2" />
        <rect x="4" y="-4" width="64" height="44" rx="3" className="fill-paper-2 stroke-ink" strokeOpacity="0.7" strokeWidth="1.2" />
        <rect y="2" width="64" height="44" rx="3" className="fill-paper-2 stroke-ink" strokeWidth="1.4" />
        <path d="M0 2l32 24 32-24" className="stroke-ink" strokeWidth="1.3" />
        <circle cx="32" cy="26" r="6" className="fill-wax" />
      </g>
      {ROUTES.map((r, i) => (
        <g key={i} style={delay(i * 0.45)}>
          <path d={r.d} className="stroke-post" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="5 5" />
          <path
            d={r.d}
            pathLength={100}
            strokeDasharray="6 100"
            strokeDashoffset={-47}
            className="art-travel stroke-post"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx={r.x} cy={r.y} r="11" className="art-node fill-paper-2 stroke-ink" strokeWidth="1.4" />
        </g>
      ))}
    </svg>
  );
}

/** 3: the link splits at #. The part before it goes up to the server; the key never does. */
function Split() {
  return (
    <svg viewBox="0 0 320 180" className="h-[180px] w-[320px] max-w-full" fill="none" aria-hidden="true">
      <g transform="translate(44,20)">
        <rect width="34" height="40" rx="4" className="fill-paper-2 stroke-ink" strokeWidth="1.4" />
        <path d="M6 12h22" className="stroke-ink" strokeWidth="1.4" />
        <circle cx="17" cy="26" r="2.5" className="fill-ink" />
      </g>
      <text x="90" y="44" className="fill-ink-2 font-mono text-[11px]">
        Sent to the server
      </text>
      <path d="M22 90h260l14 16-14 16H22z" className="fill-paper-2 stroke-ink" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="36" cy="106" r="4" className="stroke-ink" strokeWidth="1.2" />
      <g className="art-lift">
        <path d="M92 86V70" className="stroke-ink" strokeWidth="1.4" strokeDasharray="3 4" />
        <path d="M86 74l6-7 6 7" className="stroke-ink" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        <text x="50" y="110.5" className="fill-ink font-mono text-[12px]">
          /d/7fQx2kLpWm
        </text>
      </g>
      <path d="M150 92v28" className="stroke-ink" strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="2 3" />
      <text x="158" y="110.5" className="fill-wax font-mono text-[12px]">
        #q7Tz9wB3nVx0
      </text>
      <g transform="translate(166,142)">
        <g className="art-key">
          <circle cx="6" cy="6" r="5" className="stroke-wax" strokeWidth="1.5" />
          <path d="M11 6h14M20 6v5M24 6v4" className="stroke-wax" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      </g>
      <text x="198" y="152" className="fill-wax font-mono text-[11px]">
        Never sent
      </text>
    </svg>
  );
}

const steps = [
  {
    title: "Encrypted in your browser",
    tag: "In your browser",
    body: "Your file is cut into 8 MB pieces, and each piece is sealed with AES-256-GCM before it leaves this tab. Its name and type are sealed too.",
    art: <Pieces />,
    tilt: "lg:-rotate-1",
  },
  {
    title: "Stored on Bittensor",
    tag: "On Bittensor",
    body: "Only the sealed pieces are uploaded, straight to Hippius, the storage network on Bittensor subnet 75. tensorBox's own server never handles the file.",
    art: <Storage />,
    tilt: "lg:translate-y-3.5 lg:rotate-[0.6deg]",
  },
  {
    title: "The key lives only in your link",
    tag: "In the link",
    body: "It goes after the # in the link, and browsers never send that part to any server. Whoever has the link can open the file. Nobody else can, including us.",
    art: <Split />,
    tilt: "lg:-rotate-[0.4deg]",
  },
];

/** The three steps of a drop, as postcards. Their pictures play while the cards are on screen. */
export function Steps() {
  const ref = useRef<HTMLOListElement>(null);
  const play = useInView(ref);
  return (
    <ol ref={ref} data-play={play} className="mt-12 grid gap-6 lg:mt-14 lg:grid-cols-3 lg:gap-9">
      {steps.map((step, i) => (
        <li key={step.title} className={`lift paper-shadow rounded-[10px] border border-line bg-paper-2 p-5 sm:p-6 ${step.tilt}`}>
          <div className="step-art flex h-[196px] items-center justify-center overflow-hidden rounded-md border border-line bg-paper">
            {step.art}
          </div>
          <div className="mt-6 flex items-baseline justify-between gap-3">
            <span className="font-display text-2xl text-wax italic">No. {i + 1}</span>
            <span className="font-mono text-[11px] text-ink-3">{step.tag}</span>
          </div>
          <h3 className="mt-2 font-display text-[34px] leading-[1.04]">{step.title}</h3>
          <p className="mt-3.5 leading-relaxed text-ink-2">{step.body}</p>
        </li>
      ))}
    </ol>
  );
}
