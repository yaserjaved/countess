"use client";

import { AnimatePresence, motion } from "motion/react";

/** A full-screen tick, drawn once: "Delivery confirmed". */
export function SuccessCheck({ show, label }: { show: boolean; label: string }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="pointer-events-none fixed inset-0 z-[90] grid place-items-center bg-background/95"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.25 } }}
          role="status"
          aria-live="polite"
        >
          <motion.div
            className="flex flex-col items-center"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 24 }}
          >
            <div className="grid size-24 place-items-center rounded-full bg-primary text-primary-foreground">
              <svg viewBox="0 0 24 24" className="size-12" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.12, duration: 0.4, ease: "easeOut" }} />
              </svg>
            </div>
            <div className="display mt-5 text-[30px]">{label}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
