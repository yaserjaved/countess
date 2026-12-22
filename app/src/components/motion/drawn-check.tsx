"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";

/** A tick drawn in one stroke inside a circle: inline, unlike the full-screen SuccessCheck. */
export function DrawnCheck({ className, tone = "ok" }: { className?: string; tone?: "ok" | "ink" }) {
  return (
    <svg viewBox="0 0 64 64" className={cn(tone === "ok" ? "text-ok" : "text-foreground", className)} aria-hidden>
      <motion.circle
        cx="32"
        cy="32"
        r="29"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        initial={{ pathLength: 0, rotate: -90 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: "50% 50%" }}
      />
      <motion.path
        d="M20 33 l8 8 l16 -18"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.4, delay: 0.45, ease: "easeOut" }}
      />
    </svg>
  );
}
