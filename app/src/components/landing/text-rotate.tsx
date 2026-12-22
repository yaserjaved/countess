"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";

/** A word in an ink pill that changes every couple of seconds, letter by letter; the pill springs
 *  to the new width. Screen readers get the whole list once. */
export function TextRotate({ words, interval = 2200 }: { words: string[]; interval?: number }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % words.length), interval);
    return () => clearInterval(t);
  }, [words.length, interval]);

  return (
    <>
      <span className="sr-only">{words.join(", ")}</span>
      <motion.span
        layout
        aria-hidden
        transition={{ type: "spring", stiffness: 420, damping: 34 }}
        className="relative inline-flex overflow-hidden rounded-full bg-primary px-3.5 pb-1 align-baseline text-primary-foreground"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={words[i]} className="inline-flex whitespace-pre">
            {Array.from(words[i]).map((ch, j) => (
              <motion.span
                key={j}
                initial={{ y: "110%", opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: "-110%", opacity: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 32, delay: j * 0.025 }}
              >
                {ch}
              </motion.span>
            ))}
          </motion.span>
        </AnimatePresence>
      </motion.span>
    </>
  );
}
