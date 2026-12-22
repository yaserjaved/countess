"use client";

import { animate, useInView, useMotionValue, useMotionValueEvent } from "motion/react";
import { useEffect, useRef, useState } from "react";

/** A number that springs to its value (on first view, and whenever it changes).
 *  `format` turns the running value into text, e.g. money. */
export function AnimatedNumber({
  value,
  format = (n) => String(Math.round(n)),
  className,
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const mv = useMotionValue(0);
  const [text, setText] = useState(() => format(0));
  useMotionValueEvent(mv, "change", (v) => setText(format(v)));

  useEffect(() => {
    if (!inView) return;
    // A timed ease-out, not a spring: it lands exactly on the value. A spring's long tail left money
    // showing a cent short (€51.91 for €51.92) for over a second.
    const controls = animate(mv, value, { duration: 0.9, ease: [0.22, 1, 0.36, 1] });
    return () => controls.stop();
  }, [inView, value, mv]);

  return (
    <span ref={ref} className={className} aria-label={format(value)}>
      {text}
    </span>
  );
}
