"use client";

import { Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const FAQ = [
  ["Do I need an app from the App Store?", "No. Open Countess in Safari and add it to your home screen. It opens full screen, like any other app, and updates itself."],
  ["What if there's no signal in the cellar?", "Keep counting. Photos are kept safely on the phone and send themselves as soon as there's signal again. Nothing is lost and nothing needs retrying."],
  ["How sure is the count?", "Every product shows how sure Countess is. Anything it isn't certain about is flagged first, so you check those few in seconds and trust the rest."],
  ["Does my team need training?", "If they can take a photo, they can use it. There is almost no typing: counts, corrections and claims are taps, steppers and chips."],
  ["What does the supplier receive?", "A short, polite email with each missing, damaged or overcharged line, its value and links to the photos. You choose the tone and send it from your own Mail."],
  ["Who can see our counts?", "Only your account. Photos and invoices are stored privately and every count is visible to the person who made it."],
  ["Can I try it without signing up?", "Yes. Tap “Try the demo” and you're in, with nothing to fill in. Sign in with your email later to keep your counts."],
] as const;

/** Questions people ask at the back door. One open at a time. */
export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <ul className="divide-y divide-border border-y border-border">
      {FAQ.map(([q, a], i) => {
        const on = open === i;
        return (
          <li key={q}>
            <button
              type="button"
              aria-expanded={on}
              onClick={() => setOpen(on ? null : i)}
              className="flex min-h-[64px] w-full items-center justify-between gap-4 py-4 text-left"
            >
              <span className="text-[18px] leading-snug tracking-[-0.01em] sm:text-[20px]">{q}</span>
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-full border transition-colors duration-300", on ? "border-foreground bg-foreground text-background" : "border-border")}>
                <Plus className={cn("size-4 transition-transform duration-300", on && "rotate-45")} />
              </span>
            </button>
            <AnimatePresence initial={false}>
              {on && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 320, damping: 34 }}
                  className="overflow-hidden"
                >
                  <p className="max-w-2xl pr-12 pb-5 text-[16px] leading-relaxed text-muted-foreground">{a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </li>
        );
      })}
    </ul>
  );
}
