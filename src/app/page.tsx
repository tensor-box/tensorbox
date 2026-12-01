import { Minus, Plus } from "lucide-react";
import { DropZone } from "@/components/DropZone";
import { Header, Logo, Wordmark } from "@/components/Header";
import { Steps } from "@/components/Steps";
import { KineticField } from "@/components/fx/KineticField";
import { Reveal } from "@/components/fx/Reveal";

const facts = ["Free for now", "Up to 2 GB per drop", "Kept for 1, 3 or 7 days", "AES-256-GCM"];

/** Stand-in ciphertext for the postmark band. Server-rendered only, so random is fine: the browser never re-renders it. */
const strip = Array.from({ length: 96 }, () =>
  Math.floor(Math.random() * 256)
    .toString(16)
    .toUpperCase()
    .padStart(2, "0"),
).join(" ");

/** Two rows of wavy cancellation lines across the band (viewBox 0 0 1000 44). */
const WAVES = [12, 32].map((y) => `M0 ${y}q12.5 -8 25 0${" t25 0".repeat(39)}`).join(" ");

/** The hand-inked underline under "only". It draws itself once (`.ink-draw` in globals.css). */
function InkUnderline() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 24"
      preserveAspectRatio="none"
      fill="none"
      className="ink-draw absolute -bottom-[0.14em] left-[-6%] h-[0.22em] w-[112%] stroke-wax"
    >
      <path pathLength={1} d="M4 14C52 5 124 3 196 10" strokeWidth="3.5" strokeLinecap="round" />
      <path pathLength={1} d="M26 20C84 13 142 13 184 17" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

const faq = [
  {
    q: "Can tensorBox see my files?",
    a: "No. We store sealed bytes, their sizes and a few times. The key that opens a file is only in its link, after the #, and browsers don't send that part to servers.",
  },
  {
    q: "Can I trust a web page to do the encryption?",
    a: "Here's the honest limit: whoever serves this page's code could change it to leak keys. That's true of any web app that encrypts in your browser. We keep that risk small: there are no third-party scripts or analytics here, and a strict content security policy blocks code from anywhere else.",
  },
  {
    q: "What if I lose the link?",
    a: "Then nobody can open the file, and there's no reset. If you unlocked your drop list when you made the drop, you can copy the link again from My drops.",
  },
  {
    q: "How long does a drop last?",
    a: "1, 3 or 7 days, your choice. You can also stop it after a set number of downloads. Then its pieces are deleted from storage.",
  },
  {
    q: "Why sign in with a wallet?",
    a: "So only you can list and delete your drops. Signing in is a free signature on Elysium Mainnet: it moves no funds and costs no gas. The people you send links to don't need a wallet.",
  },
  {
    q: "What does it cost?",
    a: "Nothing for now. A drop holds up to 2 GB, and each wallet can keep 5 GB of live drops. Paid options for bigger and longer drops are planned.",
  },
  {
    q: "What stops people from sharing illegal files?",
    a: "Every download page has a button to report the drop, and reported drops can be deleted without opening them. Each wallet also has a storage limit.",
  },
];

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <section className="relative isolate">
          <KineticField className="-z-10" />
          <div className="mx-auto flex w-full max-w-7xl flex-col items-center px-4 pt-14 pb-12 text-center sm:px-6 sm:pt-20 lg:px-10 lg:pt-24 lg:pb-16">
            <p className="flex items-center gap-2.5 font-mono text-xs tracking-[0.06em] text-ink-3 sm:text-[13px]">
              <span aria-hidden="true" className="h-px w-7 bg-ink-3" />
              Encrypted in your browser
              <span aria-hidden="true" className="h-px w-7 bg-ink-3" />
            </p>
            <h1 className="mt-5 max-w-[1120px] font-display text-[clamp(3.5rem,9vw,7.25rem)] leading-[0.94] tracking-[-0.025em] sm:mt-6">
              Send files{" "}
              <span className="relative inline-block text-wax italic">
                only
                <InkUnderline />
              </span>{" "}
              your recipient can open.
            </h1>
            <p className="mt-8 max-w-[640px] text-[17px] leading-relaxed text-ink-2 sm:mt-10 sm:text-xl">
              Your browser encrypts the file before it leaves this tab. tensorBox stores only the sealed bytes, on
              Bittensor, and the key lives in the link you send.
            </p>
            <ul className="mt-7 flex flex-wrap justify-center gap-2.5 sm:mt-9 sm:gap-3.5">
              {facts.map((fact, i) => (
                <li key={fact} className="stamp">
                  <span className={`px-3 py-2 font-mono text-xs sm:px-3.5 sm:text-[13px] ${i === 0 ? "text-wax" : i === 3 ? "text-post" : ""}`}>
                    {fact}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="mx-auto w-full max-w-[1048px] px-4 pb-16 sm:px-6 lg:pb-24">
            <DropZone />
          </div>
        </section>

        <div aria-hidden="true" className="border-y border-line bg-paper-3">
          <div className="mx-auto flex max-w-7xl flex-col gap-2.5 px-4 py-4 sm:flex-row sm:items-center sm:gap-7 sm:px-6 sm:py-5 lg:px-10">
            <div className="flex shrink-0 items-center gap-3.5">
              <svg viewBox="0 0 56 56" fill="none" className="hidden size-14 stroke-ink sm:block">
                <circle cx="28" cy="28" r="25" strokeOpacity="0.5" strokeWidth="1.3" />
                <circle cx="28" cy="28" r="18" strokeOpacity="0.3" />
                <path d="M28 19l7.8 4.5v9L28 37l-7.8-4.5v-9zM28 28l7.8-4.5M28 28v9M28 28l-7.8-4.5" strokeOpacity="0.6" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <p className="font-mono text-xs text-ink-2 sm:text-[13px]">What the storage network sees</p>
            </div>
            <div className="relative h-9 min-w-0 overflow-hidden sm:h-11 sm:flex-1">
              <svg viewBox="0 0 1000 44" preserveAspectRatio="none" fill="none" className="absolute inset-0 size-full stroke-ink/20">
                <path d={WAVES} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
              </svg>
              <p className="ticker absolute inset-y-0 left-0 items-center font-mono text-[13px] tracking-[0.04em] whitespace-nowrap text-post sm:text-sm">
                <span className="pr-3">{strip}</span>
                <span className="pr-3">{strip}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10">
          <Reveal>
            <section aria-labelledby="how" className="pt-20 pb-6 sm:pt-28">
              <h2 id="how" className="font-display text-[clamp(2.75rem,6vw,4.5rem)] leading-none tracking-[-0.02em]">
                How a drop works
              </h2>
              <Steps />
            </section>
          </Reveal>

          <Reveal>
            <section aria-labelledby="faq" className="grid gap-10 py-20 sm:py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
              <div>
                <h2 id="faq" className="font-display text-[clamp(2.75rem,6vw,4.5rem)] leading-none tracking-[-0.02em]">
                  Questions
                </h2>
                <p className="mt-5 max-w-[300px] leading-relaxed text-ink-2">Straight answers about what tensorBox can and can&rsquo;t see.</p>
              </div>
              <div className="border-t-[1.5px] border-ink">
                {faq.map(({ q, a }) => (
                  <details key={q} className="group border-b border-line py-6">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-6 rounded-md font-display text-[clamp(1.5rem,2.4vw,1.875rem)] leading-tight [&::-webkit-details-marker]:hidden">
                      {q}
                      <Plus className="mt-1.5 size-5 shrink-0 text-ink-3 group-open:hidden" aria-hidden />
                      <Minus className="mt-1.5 hidden size-5 shrink-0 text-wax group-open:block" aria-hidden />
                    </summary>
                    <p className="mt-3.5 max-w-[720px] text-[17px] leading-relaxed text-ink-2">{a}</p>
                  </details>
                ))}
              </div>
            </section>
          </Reveal>
        </div>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-ink-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
          <p>tensorBox stores sealed drops on Hippius, Bittensor subnet 75. No analytics, no third-party scripts.</p>
          <p className="flex items-center gap-2.5 font-display text-xl text-ink">
            <Logo className="size-6" />
            <Wordmark />
          </p>
        </div>
      </footer>
    </>
  );
}
