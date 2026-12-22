"use client";

import { Check, ChefHat, ClipboardList, Martini, Package, ShoppingCart, X } from "lucide-react";
import { AnimatePresence, motion, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const ROWS = [
  ["Counting", "Crate by crate, on a clipboard, while the driver waits", "One photo. Every crate and bottle counted in seconds"],
  ["The invoice", "Lines typed into a spreadsheet after the shift", "Read for you, line by line, price by price"],
  ["Shortages", "Found next week, if anyone notices at all", "Flagged with their value before the van leaves"],
  ["Claims", "A phone call, a note, and hoping for a credit", "A clear email with photo proof, in one tap"],
  ["Reordering", "A guess, and a rush order when it runs out", "Suggested in whole cases, before you run dry"],
] as const;

const ROLES = [
  { id: "kitchen", label: "Kitchen", icon: ChefHat, text: "Check the produce and dairy delivery in a minute, with flour on your hands. Use-first lists keep waste down." },
  { id: "bar", label: "Bar", icon: Martini, text: "Count the back bar shelf by shelf. Every bottle, every crate, and every price checked against what you agreed." },
  { id: "store", label: "Storeroom", icon: Package, text: "Stock-takes that used to take an evening, done between deliveries. Works in the cellar with no signal." },
  { id: "buying", label: "Purchasing", icon: ShoppingCart, text: "Claims, supplier scores and reorder suggestions in one place. Negotiate with facts, not feelings." },
] as const;

/** Why Countess: the same five moments, on paper and with Countess. Flip between them. */
export function Why() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.5 });
  const [mode, setMode] = useState<"paper" | "countess">("paper");
  const [touched, setTouched] = useState(false);
  const [role, setRole] = useState<(typeof ROLES)[number]["id"]>("kitchen");

  // Flip to Countess once, by itself, when the comparison comes into view.
  useEffect(() => {
    if (!inView || touched) return;
    const t = setTimeout(() => setMode("countess"), 1400);
    return () => clearTimeout(t);
  }, [inView, touched]);

  const countess = mode === "countess";
  const current = ROLES.find((r) => r.id === role)!;

  return (
    <div ref={ref} className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <div className={cn("relative overflow-hidden rounded-[28px] p-5 transition-colors duration-500 sm:p-7", countess ? "panel-ink" : "liquid")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="label-mono text-muted-foreground">A delivery, two ways</div>
          <div role="radiogroup" aria-label="Compare" className={cn("flex rounded-full p-1", countess ? "bg-white/10" : "bg-muted")}>
            {(
              [
                ["paper", "On paper"],
                ["countess", "With Countess"],
              ] as const
            ).map(([v, l]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={mode === v}
                onClick={() => {
                  setTouched(true);
                  setMode(v);
                }}
                className={cn("relative h-10 rounded-full px-4 text-[14px] font-medium transition-colors", mode === v ? (countess ? "text-black" : "text-primary-foreground") : "text-muted-foreground")}
              >
                {mode === v && <motion.span layoutId="why-pill" className={cn("absolute inset-0 rounded-full", countess ? "bg-white" : "bg-primary")} transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                <span className="relative">{l}</span>
              </button>
            ))}
          </div>
        </div>

        <ul className="mt-6 divide-y divide-border">
          {ROWS.map(([what, paper, ours], i) => (
            <li key={what} className="grid grid-cols-[auto_1fr] items-start gap-4 py-3.5 sm:grid-cols-[120px_auto_1fr]">
              <span className="label-mono hidden pt-1 text-muted-foreground sm:block">{what}</span>
              <span className={cn("mt-0.5 grid size-6 place-items-center rounded-full transition-colors duration-500", countess ? "bg-ok text-black" : "bg-short/12 text-short")}>
                {countess ? <Check className="size-3.5" strokeWidth={3} /> : <X className="size-3.5" strokeWidth={3} />}
              </span>
              <div className="relative min-h-[24px]">
                <span className="label-mono mb-0.5 block text-muted-foreground sm:hidden">{what}</span>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={mode}
                    initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
                    transition={{ duration: 0.28, delay: i * 0.05 }}
                    className={cn("block text-[17px] leading-snug tracking-[-0.01em]", !countess && "text-muted-foreground line-through decoration-short/40")}
                  >
                    {countess ? ours : paper}
                  </motion.span>
                </AnimatePresence>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Who it's for */}
      <div className="liquid flex flex-col rounded-[28px] p-5 sm:p-7">
        <div className="label-mono text-muted-foreground">Made for every door it comes through</div>
        <div className="mt-4 grid grid-cols-4 gap-1.5" role="tablist" aria-label="Teams">
          {ROLES.map((r) => (
            <button
              key={r.id}
              type="button"
              role="tab"
              aria-selected={role === r.id}
              onClick={() => setRole(r.id)}
              className={cn("relative flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl text-[13px] transition-colors", role === r.id ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {role === r.id && <motion.span layoutId="role-pill" className="absolute inset-0 rounded-2xl bg-primary" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              <r.icon className="relative size-5" strokeWidth={1.7} />
              <span className="relative">{r.label}</span>
            </button>
          ))}
        </div>
        <div className="relative mt-5 min-h-[120px] flex-1">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={role} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.22 }}>
              <h3 className="display text-[30px]">
                The <em>{current.label.toLowerCase()}</em>
              </h3>
              <p className="mt-2 text-[16px] leading-relaxed text-muted-foreground">{current.text}</p>
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-muted px-4 py-3 text-[14px]">
          <ClipboardList className="size-4 shrink-0 text-muted-foreground" />
          No training needed: if they can take a photo, they can use it.
        </div>
      </div>
    </div>
  );
}
