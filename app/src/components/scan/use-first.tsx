"use client";

import { Check } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Section } from "@/components/shell/screen";
import { TONE_TEXT } from "@/components/ui/status";
import { expiryLabel, plural, unitLabel } from "@/lib/format";
import { useMarkBatchUsed, useUseFirst } from "@/lib/queries";
import { cn } from "@/lib/utils";

/** Batches to use first: expiring within a week, soonest first. Tap the tick once it's used. */
export function UseFirst() {
  const batches = useUseFirst();
  const markUsed = useMarkBatchUsed();
  const items = batches.data ?? [];
  if (!items.length) return null;

  return (
    <Section title="Use first" footer="From best-before labels you photographed. Tick a batch once it's used up.">
      <AnimatePresence initial={false}>
        {items.map((b) => {
          const when = expiryLabel(b.best_before);
          return (
            <motion.div
              key={b.id}
              layout
              exit={{ opacity: 0, height: 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 36 }}
              className="flex min-h-[64px] items-center gap-3 border-b border-border pl-4 last:border-0"
            >
              <div className="min-w-0 flex-1 py-2.5">
                <div className="truncate text-[17px] leading-snug font-medium tracking-[-0.01em]">{b.products?.name ?? "Product"}</div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[15px] text-muted-foreground">
                  <span className={cn("font-medium", TONE_TEXT[when.tone])}>{when.text}</span>
                  {b.quantity !== null && <span>· {plural(b.quantity, unitLabel(b.products?.pack_type ?? "single", 1), unitLabel(b.products?.pack_type ?? "single", 2))}</span>}
                  {b.batch && <span className="label-mono truncate">· {b.batch}</span>}
                </div>
              </div>
              <button
                type="button"
                aria-label={`Mark ${b.products?.name ?? "batch"} as used`}
                onClick={() =>
                  markUsed.mutate(
                    { id: b.id, status: "used" },
                    {
                      onSuccess: () => toast.success("Marked as used"),
                      onError: () => toast.error("Couldn't save that"),
                    },
                  )
                }
                className="mr-2 grid size-11 shrink-0 place-items-center rounded-full border border-border active:bg-muted"
              >
                <Check className="size-5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </Section>
  );
}
