"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

/**
 * Fades a block in and lifts it 16 px, once, as it scrolls into view. `data-reveal` lets globals.css show it
 * at once under reduced motion.
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      data-reveal
      className={className}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -15% 0px" }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}
