"use client";

import { motion } from "motion/react";
import type { SVGProps } from "react";

const BOTTLE =
  "M14.1 10.6h3.8v3.9c0 1.7 4.6 2.6 4.6 6.6v7.3a1.6 1.6 0 0 1-1.6 1.6H11.1a1.6 1.6 0 0 1-1.6-1.6v-7.3c0-4 4.6-4.9 4.6-6.6zM11.9 22.4h8.2v3.8h-8.2z";

/** The mark, assembled: the bottle rises into place, then the crown drops onto the cork. */
export function LogoAnimated({ delay = 0, ...props }: SVGProps<SVGSVGElement> & { delay?: number }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" overflow="visible" {...props}>
      <motion.path
        fillRule="evenodd"
        d={BOTTLE}
        initial={{ y: 6, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 22, delay }}
      />
      <motion.g
        initial={{ y: -10, opacity: 0, rotate: -14 }}
        animate={{ y: 0, opacity: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 420, damping: 14, delay: delay + 0.28 }}
        style={{ transformOrigin: "16px 9px", transformBox: "view-box" }}
      >
        <path d="M11.2 9.3 10.1 4l3.3 2.4L16 2.3l2.6 4.1L21.9 4l-1.1 5.3z" />
        <circle cx="10.1" cy="3.6" r="1" />
        <circle cx="16" cy="1.9" r="1" />
        <circle cx="21.9" cy="3.6" r="1" />
      </motion.g>
    </svg>
  );
}
