"use client";

import { forwardRef } from "react";
import { cn } from "@/lib/utils";

/** Six boxes over one real input, so iOS can fill the code from Mail (`one-time-code`). */
export const CodeBoxes = forwardRef<
  HTMLInputElement,
  { value: string; onChange: (v: string) => void; disabled?: boolean; length?: number }
>(function CodeBoxes({ value, onChange, disabled, length = 6 }, ref) {
  return (
    <div className="relative">
      <input
        ref={ref}
        aria-label="Sign-in code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={length}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, length))}
        className="peer absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
      />
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}>
        {Array.from({ length }, (_, i) => {
          const active = i === Math.min(value.length, length - 1);
          return (
            <div
              key={i}
              className={cn(
                "grid h-14 place-items-center rounded-[16px] border bg-card text-[26px] font-medium tabular transition-[border-color,transform] duration-200",
                value[i] ? "scale-100 border-foreground" : "border-input",
                active && "[.peer:focus~div_&]:border-foreground",
              )}
            >
              {value[i] ?? (active ? <span className="h-6 w-px animate-pulse bg-foreground opacity-0 [.peer:focus~div_&]:opacity-100" /> : null)}
            </div>
          );
        })}
      </div>
    </div>
  );
});
