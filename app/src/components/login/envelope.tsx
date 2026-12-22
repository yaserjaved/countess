"use client";

import { motion } from "motion/react";

const ease = [0.22, 1, 0.36, 1] as const;

/** "Sent": a letter slides into the envelope, the flap folds shut, and it lifts off a little. */
export function Envelope({ className }: { className?: string }) {
  return (
    <motion.svg
      viewBox="0 0 120 96"
      className={className}
      aria-hidden
      initial={{ y: 0 }}
      animate={{ y: [0, -6, 0] }}
      transition={{ duration: 3.2, delay: 1.3, repeat: Infinity, ease: "easeInOut" }}
    >
      {/* Back of the envelope */}
      <rect x="8" y="30" width="104" height="62" rx="8" className="fill-muted stroke-foreground" strokeWidth="2" />
      {/* The letter, sliding in */}
      <motion.g initial={{ y: -16 }} animate={{ y: 20 }} transition={{ duration: 0.7, delay: 0.15, ease }}>
        <rect x="22" y="14" width="76" height="56" rx="4" className="fill-background stroke-foreground" strokeWidth="2" />
        <rect x="32" y="26" width="34" height="4" rx="2" className="fill-foreground" />
        <rect x="32" y="36" width="56" height="3" rx="1.5" className="fill-muted-foreground" opacity="0.5" />
        <rect x="32" y="44" width="48" height="3" rx="1.5" className="fill-muted-foreground" opacity="0.5" />
      </motion.g>
      {/* Front pocket */}
      <path d="M8 44 L60 74 L112 44 L112 84 a8 8 0 0 1 -8 8 L16 92 a8 8 0 0 1 -8 -8 Z" className="fill-background stroke-foreground" strokeWidth="2" strokeLinejoin="round" />
      {/* The flap folds shut */}
      <motion.path
        d="M8 38 a8 8 0 0 1 8 -8 L104 30 a8 8 0 0 1 8 8 L60 66 Z"
        className="fill-background stroke-foreground"
        strokeWidth="2"
        strokeLinejoin="round"
        style={{ transformOrigin: "60px 30px", transformBox: "view-box" }}
        initial={{ scaleY: -1 }}
        animate={{ scaleY: 1 }}
        transition={{ duration: 0.5, delay: 0.85, ease }}
      />
      {/* The seal: a dot of ink, like the crown on the bottle */}
      <motion.circle cx="60" cy="58" r="6" className="fill-foreground" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 18, delay: 1.25 }} style={{ transformOrigin: "60px 58px", transformBox: "view-box" }} />
    </motion.svg>
  );
}
