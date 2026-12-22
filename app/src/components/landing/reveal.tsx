"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

const ease = [0.22, 1, 0.36, 1] as const;

/** Rises into place the first time it scrolls into view. */
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.7, ease, delay }}
    >
      {children}
    </motion.div>
  );
}

/** Headline lines slide up from behind a mask, one after the other. */
export function RevealLines({ lines, className }: { lines: ReactNode[]; className?: string }) {
  return (
    <span className={className}>
      {lines.map((line, i) => (
        <span key={i} className="block overflow-hidden pb-[0.08em]">
          <motion.span
            className="block"
            initial={{ y: "105%" }}
            animate={{ y: 0 }}
            transition={{ duration: 0.8, ease, delay: 0.1 + i * 0.12 }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/** A slow band of words. Duplicated once so the loop is seamless. */
export function Marquee({ items }: { items: string[] }) {
  return (
    <div className="overflow-hidden border-y border-border py-4 [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]" aria-hidden>
      <div className="marquee flex w-max">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex">
            {items.map((w) => (
              <span key={w} className="label-mono flex items-center gap-6 pr-6 text-muted-foreground">
                {w}
                <span aria-hidden className="size-1 rounded-full bg-border" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
