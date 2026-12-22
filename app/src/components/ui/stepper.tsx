"use client";

import { Minus, Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/** − count + with 44 pt buttons. Holding a button repeats, for big corrections. */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 9999,
  size = "md",
  label,
  className,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  size?: "md" | "lg";
  label: string;
  className?: string;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const current = useRef(value);
  useEffect(() => {
    current.current = value;
  }, [value]);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const start = (delta: number) => {
    const step = (delay: number) => {
      const next = Math.min(max, Math.max(min, current.current + delta));
      if (next === current.current) return stop();
      current.current = next;
      onChange(next);
      timer.current = setTimeout(() => step(Math.max(60, delay * 0.8)), delay);
    };
    step(400);
  };

  const big = size === "lg";
  const button = cn(
    "grid shrink-0 place-items-center rounded-full border border-foreground/80 bg-transparent text-foreground transition-transform active:scale-90 active:bg-muted disabled:border-border disabled:opacity-40",
    big ? "size-14" : "size-11",
  );

  return (
    <div className={cn("flex items-center gap-3", className)} role="group" aria-label={label}>
      <button
        type="button"
        className={button}
        aria-label={`Fewer ${label}`}
        disabled={value <= min}
        onPointerDown={() => start(-1)}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onChange(Math.max(min, value - 1))}
      >
        <Minus className={big ? "size-6" : "size-5"} />
      </button>
      <div
        className={cn("relative grid place-items-center overflow-hidden tabular font-semibold", big ? "h-14 min-w-20 text-[46px] tracking-[-0.04em]" : "h-11 min-w-12 text-[28px] tracking-[-0.03em]")}
        aria-live="polite"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={value}
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -12, opacity: 0 }}
            transition={{ type: "spring", stiffness: 600, damping: 36 }}
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </div>
      <button
        type="button"
        className={button}
        aria-label={`More ${label}`}
        disabled={value >= max}
        onPointerDown={() => start(1)}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onChange(Math.min(max, value + 1))}
      >
        <Plus className={big ? "size-6" : "size-5"} />
      </button>
    </div>
  );
}
