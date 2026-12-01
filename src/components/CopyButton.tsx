"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { secondary } from "./ui";

export function CopyButton({ text, label = "Copy link", className = secondary }: { text: string; label?: string; className?: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    setTimeout(() => setStatus("idle"), 2000);
  }

  return (
    <button type="button" onClick={copy} className={className}>
      {status === "copied" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      <span aria-live="polite">{status === "copied" ? "Copied" : status === "failed" ? "Couldn't copy" : label}</span>
    </button>
  );
}
